import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { VerificationChallengeRepository } from "../../domain/identity/ports/VerificationChallengeRepository";
import type { SessionStore } from "../../domain/identity/ports/SessionStore";
import type { Session } from "../../domain/identity/entities/Session";
import type { SecurityEventWriter } from "../../domain/audit/ports/SecurityEventWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { OutboxWriter } from "../../domain/shared-kernel/ports/OutboxWriter";
import { OutboxEventTypes } from "../../domain/shared-kernel/ports/OutboxWriter";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ConflictError,
  NotFoundError,
  PreconditionError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { digestMatches } from "../../shared/crypto/codeDigest";
import type { VerificationAbuseGuard } from "./VerificationAbuseGuard";

export interface ConfirmEmailChangeInput {
  readonly userId: string | null;
  readonly challengeId: string;
  readonly code: string;
  readonly sessionId: string | null;
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
  readonly ipHash: string | null;
  readonly userAgentHash: string | null;
  readonly slidingTtlSeconds: number;
  readonly absoluteTtlSeconds: number;
}

export interface ConfirmEmailChangeOutput {
  readonly email: string;
  /** Rotated session; the caller must replace the cookie with this token. */
  readonly session: Session;
}

/**
 * Completes an authenticated email change (§10.8).
 *
 * Promotion is atomic with challenge consumption, so two racing confirmations cannot both
 * succeed: `consumeChallenge` is a conditional update and only one caller wins it.
 */
export class ConfirmEmailChangeUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly challenges: VerificationChallengeRepository,
    private readonly sessions: SessionStore,
    private readonly securityEvents: SecurityEventWriter,
    private readonly outbox: OutboxWriter,
    private readonly abuseGuard: VerificationAbuseGuard,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly digestSecret: string,
  ) {}

  async execute(
    input: ConfirmEmailChangeInput,
  ): Promise<Result<ConfirmEmailChangeOutput, DomainError>> {
    if (!input.userId) {
      return err(new UnauthorizedError("Authentication required"));
    }
    if (!/^\d{6}$/.test(input.code)) {
      return err(new ValidationError("Invalid verification code format"));
    }

    const now = this.clock.now();
    const context = { userId: input.userId, orgId: null, isSuperadmin: false } as const;

    const preview = await this.uow.run(context, (tx) =>
      this.challenges.findById(input.challengeId, tx),
    );
    const allowed = await this.abuseGuard.allowAttempt({
      purpose: "EMAIL_CHANGE",
      challengeId: input.challengeId,
      normalizedIdentifier:
        preview?.purpose === "EMAIL_CHANGE" ? preview.normalizedEmail : null,
      ipAddress: input.ipAddress,
      sessionId: input.sessionId,
    });
    if (!allowed) {
      return err(new RateLimitError("Too many verification attempts"));
    }

    const outcome = await this.uow.run(context, async (tx) => {
      const challenge = await this.challenges.findById(input.challengeId, tx);
      // RLS already scopes challenges to their owner; the explicit userId comparison keeps
      // the invariant local and independent of policy drift.
      if (
        !challenge ||
        challenge.purpose !== "EMAIL_CHANGE" ||
        challenge.userId !== input.userId
      ) {
        return err(new NotFoundError("Invalid verification challenge"));
      }
      if (challenge.status === "ATTEMPTS_EXHAUSTED") {
        return err(
          new PreconditionError("Verification attempts exhausted", {
            code: "VERIFICATION_ATTEMPTS_EXHAUSTED",
          }),
        );
      }
      if (challenge.status === "CONSUMED") {
        return err(new PreconditionError("Code already used"));
      }
      if (challenge.status !== "PENDING" || challenge.expiresAt <= now) {
        return err(
          new PreconditionError("Verification code expired", {
            code: "VERIFICATION_CODE_EXPIRED",
          }),
        );
      }

      const match = digestMatches({
        secret: this.digestSecret,
        keyVersion: challenge.digestKeyVersion,
        challengeId: challenge.id,
        purpose: "EMAIL_CHANGE",
        normalizedEmail: challenge.normalizedEmail,
        userId: challenge.userId,
        code: input.code,
        expectedDigest: challenge.codeDigest,
      });
      if (!match) {
        await this.challenges.recordFailedAttempt(challenge.id, now, tx);
        return err(
          new PreconditionError("Invalid verification code", {
            code: "VERIFICATION_CODE_INVALID",
          }),
        );
      }

      const consumed = await this.challenges.consumeChallenge(challenge.id, now, tx);
      if (!consumed) {
        return err(new PreconditionError("Code already used"));
      }

      const user = await this.users.findById(input.userId!, tx);
      if (!user) return err(new NotFoundError("User not found"));

      const pending = user.pendingEmail;
      // A superseded challenge must not resurrect an abandoned address.
      if (!pending || pending.value !== challenge.normalizedEmail) {
        return err(
          new PreconditionError("This email change is no longer pending", {
            code: "EMAIL_CHANGE_SUPERSEDED",
          }),
        );
      }

      // Re-checked at promotion time: another account may have claimed the address between
      // the request and this confirmation.
      if (!(await this.users.isEmailAvailable(pending, user.id, tx))) {
        return err(
          new ConflictError("That email address is already in use", {
            code: "EMAIL_ALREADY_REGISTERED",
          }),
        );
      }

      const previousEmail = user.email.value;
      await this.users.save(user.withPendingEmailPromoted(now), tx);

      // Codes issued against either address are now meaningless.
      await this.challenges.invalidateActiveFor("EMAIL_CHANGE", pending.value, now, tx);
      await this.challenges.invalidateActiveFor(
        "EMAIL_VERIFICATION",
        previousEmail,
        now,
        tx,
      );
      await this.challenges.invalidateActiveFor(
        "PASSWORD_RESET",
        previousEmail,
        now,
        tx,
      );
      await this.challenges.invalidateGrantsForUser(user.id, now, tx);

      // §10.8 re-evaluation of OAuth implications: provider links are keyed by
      // providerUserId, so they survive an email change untouched, and
      // CompleteOAuthLoginUseCase still refuses to auto-link by address. Record the
      // provider count so an auditor can see the login-method surface at change time.
      const linkedProviders = await this.users.listOAuthAccounts(user.id, tx);

      await this.securityEvents.append(
        {
          userId: user.id,
          eventType: "auth.email.changed",
          ipHash: input.ipHash,
          userAgentHash: input.userAgentHash,
          metadata: {
            challengeId: challenge.id,
            linkedProviderCount: linkedProviders.length,
            hasPasswordCredential: user.passwordHash !== null,
          },
        },
        tx,
      );
      await this.outbox.append(
        {
          eventType: OutboxEventTypes.EMAIL_SEND,
          aggregateType: "User",
          aggregateId: user.id,
          actorUserId: user.id,
          deduplicationKey: `email-changed-notice:${challenge.id}`,
          payload: {
            to: previousEmail,
            subject: "Your account email address was changed",
            html: "<p>This address is no longer the sign-in email for your account, and all sessions were signed out. If you did not do this, contact support immediately.</p>",
            text: "This address is no longer the sign-in email for your account, and all sessions were signed out. If you did not do this, contact support immediately.",
            tags: [{ name: "type", value: "email_changed" }],
          },
        },
        tx,
      );

      return ok({ email: pending.value });
    });

    if (!outcome.ok) {
      return outcome;
    }

    // Identity changed: rotate. Every existing session — including this one — is dropped
    // and a fresh token is issued to the caller.
    await this.sessions.revokeAllForUser(input.userId);
    const session = await this.sessions.create(
      {
        userId: input.userId,
        lastUsedOrgId: null,
        userAgent: input.userAgent,
        ipAddress: input.ipAddress,
        slidingTtlSeconds: input.slidingTtlSeconds,
        absoluteTtlSeconds: input.absoluteTtlSeconds,
      },
      now,
    );

    return ok({ email: outcome.value.email, session });
  }
}
