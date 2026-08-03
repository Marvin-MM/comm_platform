import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { VerificationChallengeRepository } from "../../domain/identity/ports/VerificationChallengeRepository";
import { VerificationChallenge } from "../../domain/identity/entities/VerificationChallenge";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { OutboxWriter } from "../../domain/shared-kernel/ports/OutboxWriter";
import { OutboxEventTypes } from "../../domain/shared-kernel/ports/OutboxWriter";
import type { EmailDeliverySecretStore } from "../../domain/shared-kernel/ports/EmailDeliverySecretStore";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import { ok, type Result } from "../../domain/shared-kernel/result/Result";
import { Email } from "../../domain/identity/value-objects/Email";
import {
  digestVerificationCode,
  generateSixDigitCode,
} from "../../shared/crypto/codeDigest";
import { createHash } from "node:crypto";
import type { VerificationAbuseGuard } from "./VerificationAbuseGuard";

export class RequestPasswordResetCodeUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly challenges: VerificationChallengeRepository,
    private readonly deliverySecrets: EmailDeliverySecretStore,
    private readonly outbox: OutboxWriter,
    private readonly abuseGuard: VerificationAbuseGuard,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly digestSecret: string,
    private readonly digestKeyVersion: number,
  ) {}

  async execute(input: {
    email: string;
    ipAddress: string | null;
    userAgent: string | null;
    sessionId: string | null;
  }): Promise<Result<{ ok: true }, DomainError>> {
    const emailResult = Email.create(input.email);
    const allowed = await this.abuseGuard.allowRequest({
      purpose: "PASSWORD_RESET",
      normalizedIdentifier: emailResult.ok ? emailResult.value.value : null,
      ipAddress: input.ipAddress,
      sessionId: input.sessionId,
    });
    if (!allowed) return ok({ ok: true });

    if (!emailResult.ok) {
      return ok({ ok: true });
    }
    const normalized = emailResult.value.value;
    const ip = input.ipAddress ?? "unknown";

    const user = await this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => this.users.findByEmail(emailResult.value, tx),
    );
    if (!user || !user.passwordHash) {
      return ok({ ok: true });
    }

    const now = this.clock.now();
    const challengeId = this.ids.generate();
    const deliverySecretId = this.ids.generate();
    const code = generateSixDigitCode();
    const digest = digestVerificationCode({
      secret: this.digestSecret,
      keyVersion: this.digestKeyVersion,
      challengeId,
      purpose: "PASSWORD_RESET",
      normalizedEmail: normalized,
      userId: user.id,
      code,
    });

    await this.uow.run(
      { userId: user.id, orgId: null, isSuperadmin: false },
      async (tx) => {
        await this.challenges.invalidateActiveFor(
          "PASSWORD_RESET",
          normalized,
          now,
          tx,
        );
        await this.challenges.save(
          VerificationChallenge.create({
            id: challengeId,
            userId: user.id,
            normalizedEmail: normalized,
            purpose: "PASSWORD_RESET",
            codeDigest: digest,
            digestKeyVersion: this.digestKeyVersion,
            status: "PENDING",
            expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
            consumedAt: null,
            invalidatedAt: null,
            failedAttempts: 0,
            maxAttempts: 5,
            requestedIpHash: createHash("sha256").update(ip).digest("hex").slice(0, 32),
            requestedUserAgentHash: input.userAgent
              ? createHash("sha256").update(input.userAgent).digest("hex").slice(0, 32)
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
            purpose: "PASSWORD_RESET_CODE",
            payload: {
              template: "PASSWORD_RESET_CODE",
              to: normalized,
              code,
              challengeId,
              expiresMinutes: 10,
            },
            expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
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
              template: "PASSWORD_RESET_CODE",
              tags: [
                { name: "type", value: "password_reset_code" },
              ],
            },
          },
          tx,
        );
      },
    );

    return ok({ ok: true });
  }
}
