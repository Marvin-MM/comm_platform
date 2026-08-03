import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { VerificationChallengeRepository } from "../../domain/identity/ports/VerificationChallengeRepository";
import type { SessionStore } from "../../domain/identity/ports/SessionStore";
import type { PasswordHasher } from "../../domain/identity/ports/PasswordHasher";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { OutboxWriter } from "../../domain/shared-kernel/ports/OutboxWriter";
import { OutboxEventTypes } from "../../domain/shared-kernel/ports/OutboxWriter";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  NotFoundError,
  PreconditionError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { hashToken } from "../../shared/crypto/tokenHash";
import type { PasswordPolicy } from "./PasswordPolicy";

/**
 * Completes password reset using a one-time grant. Does not auto-login.
 * Revokes all sessions and invalidates remaining challenges/grants.
 */
export class CompletePasswordResetWithGrantUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly challenges: VerificationChallengeRepository,
    private readonly sessions: SessionStore,
    private readonly hasher: PasswordHasher,
    private readonly outbox: OutboxWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly passwordPolicy: PasswordPolicy,
  ) {}

  async execute(input: {
    resetGrant: string;
    newPassword: string;
  }): Promise<Result<{ ok: true }, DomainError>> {
    const acceptable = await this.passwordPolicy.assertAcceptable(input.newPassword);
    if (!acceptable.ok) return acceptable;

    const now = this.clock.now();
    const tokenDigest = hashToken(input.resetGrant);
    const passwordHash = await this.hasher.hash(input.newPassword);

    const outcome = await this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        const consumedGrant = await this.challenges.consumeGrantByTokenDigest(
          tokenDigest,
          now,
          tx,
        );
        if (!consumedGrant) {
          return err(
            new PreconditionError("Invalid or expired reset grant", {
              code: "RESET_GRANT_INVALID",
            }),
          );
        }
        const user = await this.users.findById(consumedGrant.userId, tx);
        if (!user) return err(new NotFoundError("User not found"));

        await this.users.save(user.withPasswordHash(passwordHash, now), tx);
        await this.challenges.invalidateGrantsForUser(user.id, now, tx);
        await this.challenges.invalidateActiveFor(
          "PASSWORD_RESET",
          user.email.value,
          now,
          tx,
        );
        await this.outbox.append(
          {
            eventType: OutboxEventTypes.EMAIL_SEND,
            aggregateType: "User",
            aggregateId: user.id,
            actorUserId: user.id,
            payload: {
              to: user.email.value,
              subject: "Your password was changed",
              html: "<p>Your password was changed successfully. If you did not do this, contact support.</p>",
              text: "Your password was changed successfully. If you did not do this, contact support.",
              tags: [{ name: "type", value: "password_changed" }],
            },
          },
          tx,
        );
        return ok({ userId: user.id, email: user.email.value });
      },
    );
    if (!outcome.ok) return outcome;

    await this.sessions.revokeAllForUser(outcome.value.userId);

    return ok({ ok: true });
  }
}
