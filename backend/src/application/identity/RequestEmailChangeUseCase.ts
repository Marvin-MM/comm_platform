import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { VerificationChallengeRepository } from "../../domain/identity/ports/VerificationChallengeRepository";
import { VerificationChallenge } from "../../domain/identity/entities/VerificationChallenge";
import type { SecurityEventWriter } from "../../domain/audit/ports/SecurityEventWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { OutboxWriter } from "../../domain/shared-kernel/ports/OutboxWriter";
import { OutboxEventTypes } from "../../domain/shared-kernel/ports/OutboxWriter";
import type { EmailDeliverySecretStore } from "../../domain/shared-kernel/ports/EmailDeliverySecretStore";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ConflictError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { Email } from "../../domain/identity/value-objects/Email";
import {
  digestVerificationCode,
  generateSixDigitCode,
} from "../../shared/crypto/codeDigest";
import { createHash } from "node:crypto";
import type { VerificationAbuseGuard } from "./VerificationAbuseGuard";
import type { RecentAuthGuard } from "./RecentAuthGuard";

const CHALLENGE_TTL_MINUTES = 15;

export interface RequestEmailChangeInput {
  readonly userId: string | null;
  readonly newEmail: string;
  readonly currentPassword: string | null;
  readonly sessionCreatedAt: Date | null;
  readonly sessionId: string | null;
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
  readonly ipHash: string | null;
  readonly userAgentHash: string | null;
}

/**
 * Starts an authenticated email change (§10.8).
 *
 * The verified primary email is never touched here: the new address is parked in
 * `pendingEmail` and must prove ownership with a six-digit code. Two notifications go out —
 * the code to the new address, and a heads-up to the old one so a hijacked session cannot
 * silently move the account.
 */
export class RequestEmailChangeUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly challenges: VerificationChallengeRepository,
    private readonly deliverySecrets: EmailDeliverySecretStore,
    private readonly securityEvents: SecurityEventWriter,
    private readonly outbox: OutboxWriter,
    private readonly abuseGuard: VerificationAbuseGuard,
    private readonly recentAuth: RecentAuthGuard,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly digestSecret: string,
    private readonly digestKeyVersion: number,
  ) {}

  async execute(
    input: RequestEmailChangeInput,
  ): Promise<Result<{ ok: true; expiresAt: Date; challengeId: string }, DomainError>> {
    if (!input.userId) {
      return err(new UnauthorizedError("Authentication required"));
    }
    const emailResult = Email.create(input.newEmail);
    if (!emailResult.ok) {
      return emailResult;
    }
    const newEmail = emailResult.value;

    const now = this.clock.now();
    const user = await this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      (tx) => this.users.findById(input.userId!, tx),
    );
    if (!user) {
      return err(new NotFoundError("User not found"));
    }

    const proof = await this.recentAuth.assertRecentAuth({
      user,
      currentPassword: input.currentPassword,
      sessionCreatedAt: input.sessionCreatedAt,
      now,
    });
    if (!proof.ok) {
      return proof;
    }

    if (newEmail.value === user.email.value) {
      return err(
        new ValidationError("New email matches the current address", {
          code: "EMAIL_UNCHANGED",
        }),
      );
    }

    // Throttled after the auth proof so an attacker cannot burn a victim's budget without
    // already holding valid credentials.
    const allowed = await this.abuseGuard.allowRequest({
      purpose: "EMAIL_CHANGE",
      normalizedIdentifier: newEmail.value,
      ipAddress: input.ipAddress,
      sessionId: input.sessionId,
    });
    if (!allowed) {
      return err(new RateLimitError("Too many email change requests"));
    }

    const challengeId = this.ids.generate();
    const deliverySecretId = this.ids.generate();
    const code = generateSixDigitCode();
    const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_MINUTES * 60 * 1000);
    const digest = digestVerificationCode({
      secret: this.digestSecret,
      keyVersion: this.digestKeyVersion,
      challengeId,
      purpose: "EMAIL_CHANGE",
      normalizedEmail: newEmail.value,
      userId: user.id,
      code,
    });
    const oldEmail = user.email.value;

    const outcome = await this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      async (tx) => {
        // Checked inside the transaction. `findByEmail` cannot serve here: RLS hides other
        // users' rows, so it always reports "free" and the conflict would only surface as
        // a raw unique violation. The availability oracle returns a boolean and no row data.
        if (!(await this.users.isEmailAvailable(newEmail, user.id, tx))) {
          return err(
            new ConflictError("That email address is already in use", {
              code: "EMAIL_ALREADY_REGISTERED",
            }),
          );
        }

        await this.users.save(user.withPendingEmail(newEmail, now), tx);

        // A new request supersedes any earlier claim; expiry is never extended (§10.4).
        await this.challenges.invalidateActiveFor(
          "EMAIL_CHANGE",
          newEmail.value,
          now,
          tx,
        );
        await this.challenges.save(
          VerificationChallenge.create({
            id: challengeId,
            userId: user.id,
            normalizedEmail: newEmail.value,
            purpose: "EMAIL_CHANGE",
            codeDigest: digest,
            digestKeyVersion: this.digestKeyVersion,
            status: "PENDING",
            expiresAt,
            consumedAt: null,
            invalidatedAt: null,
            failedAttempts: 0,
            maxAttempts: 5,
            requestedIpHash: hashOpaque(input.ipAddress ?? "unknown"),
            requestedUserAgentHash: input.userAgent
              ? hashOpaque(input.userAgent)
              : null,
            lastAttemptAt: null,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        await this.deliverySecrets.create(
          {
            id: deliverySecretId,
            referenceId: challengeId,
            challengeId,
            purpose: "EMAIL_CHANGE_CODE",
            payload: {
              template: "EMAIL_CHANGE_CODE",
              to: newEmail.value,
              code,
              challengeId,
              expiresMinutes: CHALLENGE_TTL_MINUTES,
            },
            expiresAt,
            createdAt: now,
          },
          tx,
        );
        await this.outbox.append(
          {
            eventType: OutboxEventTypes.EMAIL_SEND,
            aggregateType: "VerificationChallenge",
            aggregateId: challengeId,
            actorUserId: user.id,
            payload: {
              deliverySecretId,
              template: "EMAIL_CHANGE_CODE",
              tags: [{ name: "type", value: "email_change_code" }],
            },
          },
          tx,
        );
        // Notice to the outgoing address. Carries no code and no full new address —
        // a masked hint is enough to recognise an unexpected change.
        await this.outbox.append(
          {
            eventType: OutboxEventTypes.EMAIL_SEND,
            aggregateType: "User",
            aggregateId: user.id,
            actorUserId: user.id,
            deduplicationKey: `email-change-notice:${challengeId}`,
            payload: {
              to: oldEmail,
              subject: "An email change was requested for your account",
              html: `<p>Someone requested changing this account's email address to <strong>${maskEmail(newEmail.value)}</strong>.</p><p>This address stays active until the new one is confirmed. If you did not request this, change your password immediately.</p>`,
              text: `Someone requested changing this account's email address to ${maskEmail(newEmail.value)}. This address stays active until the new one is confirmed. If you did not request this, change your password immediately.`,
              tags: [{ name: "type", value: "email_change_requested" }],
            },
          },
          tx,
        );
        await this.securityEvents.append(
          {
            userId: user.id,
            eventType: "auth.email.change_requested",
            ipHash: input.ipHash,
            userAgentHash: input.userAgentHash,
            // Never the raw new address: security events are broadly readable by platform
            // support, and the change is not confirmed yet.
            metadata: { challengeId, newEmailHint: maskEmail(newEmail.value) },
          },
          tx,
        );
        // The challenge id is the handle the confirm step needs. Without it in the response
        // the flow is unfinishable: `confirmEmailChange(challengeId, code)` requires an id
        // the caller has no other way to obtain. It is a workflow handle, not a secret — the
        // six-digit code sent to the new address is what actually authorises the change.
        return ok({ ok: true as const, expiresAt, challengeId });
      },
    );

    return outcome;
  }
}

function hashOpaque(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

/** `alice@example.com` → `a***e@example.com`; enough to recognise, not enough to harvest. */
function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at <= 0) return "***";
  const local = email.slice(0, at);
  const domain = email.slice(at);
  if (local.length <= 2) return `${local[0]}***${domain}`;
  return `${local[0]}***${local[local.length - 1]}${domain}`;
}
