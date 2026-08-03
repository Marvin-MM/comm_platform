import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { VerificationChallengeRepository } from "../../domain/identity/ports/VerificationChallengeRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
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
import type { VerificationAbuseGuard } from "./VerificationAbuseGuard";

export class VerifyEmailCodeUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly challenges: VerificationChallengeRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly digestSecret: string,
    private readonly abuseGuard: VerificationAbuseGuard,
  ) {}

  async execute(input: {
    challengeId: string;
    code: string;
    ipAddress: string | null;
    sessionId: string | null;
  }): Promise<Result<{ userId: string }, DomainError>> {
    if (!/^\d{6}$/.test(input.code)) {
      return err(new ValidationError("Invalid verification code format"));
    }
    const now = this.clock.now();
    const preview = await this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      (tx) => this.challenges.findById(input.challengeId, tx),
    );
    const allowed = await this.abuseGuard.allowAttempt({
      purpose: "EMAIL_VERIFICATION",
      challengeId: input.challengeId,
      normalizedIdentifier:
        preview?.purpose === "EMAIL_VERIFICATION"
          ? preview.normalizedEmail
          : null,
      ipAddress: input.ipAddress,
      sessionId: input.sessionId,
    });
    if (!allowed) {
      return err(new RateLimitError("Too many verification attempts"));
    }

    return this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        const challenge = await this.challenges.findById(input.challengeId, tx);
        if (!challenge || challenge.purpose !== "EMAIL_VERIFICATION") {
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
          purpose: "EMAIL_VERIFICATION",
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
        if (!challenge.userId) {
          return err(new NotFoundError("User not found"));
        }
        const user = await this.users.findById(challenge.userId, tx);
        if (!user) return err(new NotFoundError("User not found"));
        if (!user.isEmailVerified) {
          await this.users.save(user.withEmailVerified(now), tx);
        }
        return ok({ userId: user.id });
      },
    );
  }
}
