import type { VerificationChallengeRepository } from "../../domain/identity/ports/VerificationChallengeRepository";
import { PasswordResetGrant } from "../../domain/identity/entities/PasswordResetGrant";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  NotFoundError,
  PreconditionError,
  RateLimitError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { digestMatches } from "../../shared/crypto/codeDigest";
import { generateSecureToken, hashToken } from "../../shared/crypto/tokenHash";
import type { VerificationAbuseGuard } from "./VerificationAbuseGuard";

/**
 * Consumes a 6-digit reset code and issues a high-entropy one-time grant.
 * Raw grant token returned once; only digest stored.
 */
export class VerifyPasswordResetCodeUseCase {
  constructor(
    private readonly challenges: VerificationChallengeRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly digestSecret: string,
    private readonly digestKeyVersion: number,
    private readonly abuseGuard: VerificationAbuseGuard,
  ) {}

  async execute(input: {
    challengeId: string;
    code: string;
    ipAddress: string | null;
    sessionId: string | null;
  }): Promise<Result<{ resetGrant: string; expiresAt: string }, DomainError>> {
    if (!/^\d{6}$/.test(input.code)) {
      return err(new ValidationError("Invalid code format"));
    }
    const now = this.clock.now();
    const preview = await this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      (tx) => this.challenges.findById(input.challengeId, tx),
    );
    const allowed = await this.abuseGuard.allowAttempt({
      purpose: "PASSWORD_RESET",
      challengeId: input.challengeId,
      normalizedIdentifier:
        preview?.purpose === "PASSWORD_RESET" ? preview.normalizedEmail : null,
      ipAddress: input.ipAddress,
      sessionId: input.sessionId,
    });
    if (!allowed) {
      return err(new RateLimitError("Too many reset-code attempts"));
    }

    return this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        const challenge = await this.challenges.findById(input.challengeId, tx);
        if (!challenge || challenge.purpose !== "PASSWORD_RESET") {
          return err(new NotFoundError("Invalid reset challenge"));
        }
        if (challenge.status === "ATTEMPTS_EXHAUSTED") {
          return err(
            new PreconditionError("Verification attempts exhausted", {
              code: "VERIFICATION_ATTEMPTS_EXHAUSTED",
            }),
          );
        }
        if (challenge.status !== "PENDING" || challenge.expiresAt <= now) {
          return err(
            new PreconditionError("Reset code expired", {
              code: "VERIFICATION_CODE_EXPIRED",
            }),
          );
        }

        const match = digestMatches({
          secret: this.digestSecret,
          keyVersion: challenge.digestKeyVersion,
          challengeId: challenge.id,
          purpose: "PASSWORD_RESET",
          normalizedEmail: challenge.normalizedEmail,
          userId: challenge.userId,
          code: input.code,
          expectedDigest: challenge.codeDigest,
        });
        if (!match) {
          await this.challenges.recordFailedAttempt(challenge.id, now, tx);
          return err(
            new PreconditionError("Invalid reset code", {
              code: "VERIFICATION_CODE_INVALID",
            }),
          );
        }

        if (!challenge.userId) {
          return err(new NotFoundError("User not found"));
        }

        const consumed = await this.challenges.consumeChallenge(challenge.id, now, tx);
        if (!consumed) {
          return err(new PreconditionError("Code already used"));
        }
        await this.challenges.invalidateGrantsForUser(challenge.userId, now, tx);

        const rawGrant = generateSecureToken(32);
        const grantId = this.ids.generate();
        const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
        await this.challenges.saveGrant(
          PasswordResetGrant.create({
            id: grantId,
            userId: challenge.userId,
            tokenDigest: hashToken(rawGrant),
            digestKeyVersion: this.digestKeyVersion,
            expiresAt,
            consumedAt: null,
            createdAt: now,
          }),
          tx,
        );

        return ok({
          resetGrant: rawGrant,
          expiresAt: expiresAt.toISOString(),
        });
      },
    );
  }
}
