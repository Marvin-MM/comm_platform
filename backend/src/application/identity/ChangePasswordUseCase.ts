import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { VerificationChallengeRepository } from "../../domain/identity/ports/VerificationChallengeRepository";
import type { SessionStore } from "../../domain/identity/ports/SessionStore";
import type { PasswordHasher } from "../../domain/identity/ports/PasswordHasher";
import type { Session } from "../../domain/identity/entities/Session";
import type { SecurityEventWriter } from "../../domain/audit/ports/SecurityEventWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { OutboxWriter } from "../../domain/shared-kernel/ports/OutboxWriter";
import { OutboxEventTypes } from "../../domain/shared-kernel/ports/OutboxWriter";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import type { PasswordPolicy } from "./PasswordPolicy";

export interface ChangePasswordInput {
  readonly userId: string | null;
  readonly currentSessionId: string | null;
  readonly currentPassword: string;
  readonly newPassword: string;
  readonly userAgent: string | null;
  readonly ipAddress: string | null;
  readonly ipHash: string | null;
  readonly userAgentHash: string | null;
  readonly slidingTtlSeconds: number;
  readonly absoluteTtlSeconds: number;
}

export interface ChangePasswordOutput {
  /** Freshly rotated session; the caller must replace the cookie with this token. */
  readonly session: Session;
}

/**
 * Authenticated password change (§9.1).
 *
 * Requires the current password as recent-auth proof, then rotates the session and revokes
 * every other one — a password change is exactly the moment a compromised device must lose
 * access, so surviving sessions would defeat the point.
 */
export class ChangePasswordUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly challenges: VerificationChallengeRepository,
    private readonly sessions: SessionStore,
    private readonly hasher: PasswordHasher,
    private readonly securityEvents: SecurityEventWriter,
    private readonly outbox: OutboxWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly passwordPolicy: PasswordPolicy,
  ) {}

  async execute(
    input: ChangePasswordInput,
  ): Promise<Result<ChangePasswordOutput, DomainError>> {
    if (!input.userId) {
      return err(new UnauthorizedError("Authentication required"));
    }

    const now = this.clock.now();

    // Load and verify the current credential before doing any work, and before running the
    // breach lookup, so an unauthenticated caller cannot use this path as an oracle.
    const existing = await this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      async (tx) => this.users.findById(input.userId!, tx),
    );
    if (!existing) {
      return err(new NotFoundError("User not found"));
    }
    if (!existing.passwordHash) {
      return err(
        new PreconditionError(
          "This account has no password credential. Use password reset to create one.",
          { code: "PASSWORD_NOT_SET" },
        ),
      );
    }
    const currentValid = await this.hasher.verify(
      input.currentPassword,
      existing.passwordHash,
    );
    if (!currentValid) {
      await this.recordSecurityEvent(input, "auth.password.change_failure", {
        reason: "invalid_current_password",
      });
      return err(new UnauthorizedError("Current password is incorrect"));
    }

    const acceptable = await this.passwordPolicy.assertAcceptable(input.newPassword);
    if (!acceptable.ok) {
      return acceptable;
    }
    // Reusing the same password is not a security failure but it is not a change either;
    // rejecting it keeps the "all other sessions were revoked" promise meaningful.
    if (await this.hasher.verify(input.newPassword, existing.passwordHash)) {
      return err(
        new PreconditionError("New password must differ from the current password", {
          code: "PASSWORD_UNCHANGED",
        }),
      );
    }

    const passwordHash = await this.hasher.hash(input.newPassword);

    const written = await this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      async (tx) => {
        const user = await this.users.findById(input.userId!, tx);
        if (!user) return err(new NotFoundError("User not found"));

        await this.users.save(user.withPasswordHash(passwordHash, now), tx);
        // A password change also settles any in-flight reset: leaving grants or reset
        // challenges live would let an old email keep changing the new password.
        await this.challenges.invalidateGrantsForUser(user.id, now, tx);
        await this.challenges.invalidateActiveFor(
          "PASSWORD_RESET",
          user.email.value,
          now,
          tx,
        );
        await this.securityEvents.append(
          {
            userId: user.id,
            eventType: "auth.password.changed",
            ipHash: input.ipHash,
            userAgentHash: input.userAgentHash,
            metadata: { method: "authenticated_change" },
          },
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
              html: "<p>Your password was changed and all other sessions were signed out. If you did not do this, reset your password and contact support.</p>",
              text: "Your password was changed and all other sessions were signed out. If you did not do this, reset your password and contact support.",
              tags: [{ name: "type", value: "password_changed" }],
            },
          },
          tx,
        );
        return ok({ email: user.email.value });
      },
    );
    if (!written.ok) {
      return written;
    }

    // Revoke-then-create is the rotation: the old cookie is dead, every other device is
    // signed out, and the caller receives a brand-new token.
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

    return ok({ session });
  }

  private async recordSecurityEvent(
    input: ChangePasswordInput,
    eventType: string,
    metadata: Readonly<Record<string, unknown>>,
  ): Promise<void> {
    await this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      (tx) =>
        this.securityEvents.append(
          {
            userId: input.userId,
            eventType,
            ipHash: input.ipHash,
            userAgentHash: input.userAgentHash,
            metadata,
          },
          tx,
        ),
    );
  }
}
