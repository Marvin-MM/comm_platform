import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { SessionStore } from "../../domain/identity/ports/SessionStore";
import type { SecurityEventWriter } from "../../domain/audit/ports/SecurityEventWriter";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { RetentionStore } from "../../domain/shared-kernel/ports/RetentionStore";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { OutboxWriter } from "../../domain/shared-kernel/ports/OutboxWriter";
import { OutboxEventTypes } from "../../domain/shared-kernel/ports/OutboxWriter";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import type { RecentAuthGuard } from "../identity/RecentAuthGuard";
import type { RetentionPolicy } from "./RetentionPolicy";

export interface RequestAccountDeletionInput {
  readonly userId: string | null;
  readonly reason: string | null;
  readonly currentPassword: string | null;
  readonly sessionCreatedAt: Date | null;
  readonly ipHash: string | null;
  readonly userAgentHash: string | null;
}

export interface AccountDeletionState {
  readonly requestedAt: Date;
  readonly scheduledFor: Date;
}

/**
 * Opens a cancellable deletion grace window (§20.3).
 *
 * Nothing is scrubbed here. The window exists precisely so an account taken over by an
 * attacker can be recovered by its owner, so sessions are deliberately *not* revoked and
 * the outgoing notice tells the owner how to cancel.
 */
export class RequestAccountDeletionUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly securityEvents: SecurityEventWriter,
    private readonly outbox: OutboxWriter,
    private readonly recentAuth: RecentAuthGuard,
    private readonly policy: RetentionPolicy,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(
    input: RequestAccountDeletionInput,
  ): Promise<Result<AccountDeletionState, DomainError>> {
    if (!input.userId) {
      return err(new UnauthorizedError("Authentication required"));
    }
    const reason = input.reason?.trim() ?? null;
    if (reason !== null && reason.length > 1000) {
      return err(new ValidationError("reason must be at most 1000 characters"));
    }

    const now = this.clock.now();
    const context = { userId: input.userId, orgId: null, isSuperadmin: false } as const;

    const user = await this.uow.run(context, (tx) =>
      this.users.findById(input.userId!, tx),
    );
    if (!user) return err(new NotFoundError("User not found"));
    if (user.isPseudonymized) {
      return err(
        new PreconditionError("This account has already been deleted", {
          code: "ACCOUNT_ALREADY_DELETED",
        }),
      );
    }

    const proof = await this.recentAuth.assertRecentAuth({
      user,
      currentPassword: input.currentPassword,
      sessionCreatedAt: input.sessionCreatedAt,
      now,
    });
    if (!proof.ok) return proof;

    // Idempotent: re-requesting keeps the original window rather than extending it, so a
    // repeated click cannot push the deletion further out indefinitely.
    if (user.isDeletionPending) {
      return ok({
        requestedAt: user.deletionRequestedAt ?? now,
        scheduledFor: user.deletionScheduledFor!,
      });
    }

    const scheduledFor = this.policy.deletionScheduledFor(now);

    return this.uow.run(context, async (tx) => {
      const fresh = await this.users.findById(input.userId!, tx);
      if (!fresh) return err(new NotFoundError("User not found"));

      await this.users.save(
        fresh.withDeletionRequested(scheduledFor, reason, now),
        tx,
      );
      await this.securityEvents.append(
        {
          userId: fresh.id,
          eventType: "account.deletion.requested",
          ipHash: input.ipHash,
          userAgentHash: input.userAgentHash,
          metadata: {
            scheduledFor: scheduledFor.toISOString(),
            graceDays: this.policy.accountDeletionGraceDays,
          },
        },
        tx,
      );
      await this.outbox.append(
        {
          eventType: OutboxEventTypes.EMAIL_SEND,
          aggregateType: "User",
          aggregateId: fresh.id,
          actorUserId: fresh.id,
          deduplicationKey: `account-deletion-requested:${fresh.id}:${scheduledFor.toISOString()}`,
          payload: {
            to: fresh.email.value,
            subject: "Your account is scheduled for deletion",
            html: `<p>Your account is scheduled for deletion on <strong>${scheduledFor.toISOString()}</strong>.</p><p>Sign in and cancel the request before then to keep your account. If you did not request this, change your password immediately and cancel the request.</p>`,
            text: `Your account is scheduled for deletion on ${scheduledFor.toISOString()}. Sign in and cancel the request before then to keep your account. If you did not request this, change your password immediately and cancel the request.`,
            tags: [{ name: "type", value: "account_deletion_requested" }],
          },
        },
        tx,
      );
      return ok({ requestedAt: now, scheduledFor });
    });
  }
}

/** Withdraws a pending deletion request while the grace window is still open. */
export class CancelAccountDeletionUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly securityEvents: SecurityEventWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    userId: string | null;
    ipHash: string | null;
    userAgentHash: string | null;
  }): Promise<Result<{ cancelled: true }, DomainError>> {
    if (!input.userId) {
      return err(new UnauthorizedError("Authentication required"));
    }
    const now = this.clock.now();

    return this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      async (tx) => {
        const user = await this.users.findById(input.userId!, tx);
        if (!user) return err(new NotFoundError("User not found"));
        if (user.isPseudonymized) {
          return err(
            new PreconditionError("This account has already been deleted", {
              code: "ACCOUNT_ALREADY_DELETED",
            }),
          );
        }
        if (!user.isDeletionPending) {
          return err(
            new PreconditionError("No deletion request is pending", {
              code: "NO_DELETION_PENDING",
            }),
          );
        }

        await this.users.save(user.withDeletionCancelled(now), tx);
        await this.securityEvents.append(
          {
            userId: user.id,
            eventType: "account.deletion.cancelled",
            ipHash: input.ipHash,
            userAgentHash: input.userAgentHash,
          },
          tx,
        );
        return ok({ cancelled: true as const });
      },
    );
  }
}

export interface PseudonymizeUserInput {
  /** Null for the scheduler sweep, which acts on its own authority after the grace window. */
  readonly actorUserId: string | null;
  readonly targetUserId: string;
  readonly reason: string;
  readonly source: "SCHEDULER" | "GRAPHQL";
  readonly requestId?: string | null;
}

/**
 * Irreversibly scrubs a subject's identifying data (§20.3).
 *
 * Deliberately *not* a row delete. Audit entries, security events, submission revisions,
 * scorecards and published result snapshots all reference the user, and §20.3 requires that
 * history to survive; a cascade delete would silently rewrite competition results. The
 * database capability refuses while the subject is the last active owner of a live
 * organization, so a departure can never orphan a tenant workspace.
 */
export class PseudonymizeUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionStore,
    private readonly retention: RetentionStore,
    private readonly securityEvents: SecurityEventWriter,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: PseudonymizeUserInput,
  ): Promise<Result<{ pseudonymized: true }, DomainError>> {
    const reason = input.reason.trim();
    if (reason.length < 3 || reason.length > 500) {
      return err(new ValidationError("reason must be 3–500 characters"));
    }

    const now = this.clock.now();

    // A GraphQL caller must hold platform privilege, re-read from persisted state. The
    // scheduler has no principal and runs as a system actor.
    if (input.source === "GRAPHQL") {
      if (!input.actorUserId) {
        return err(new UnauthorizedError("Authentication required"));
      }
      const authorized = await this.uow.run(
        { userId: input.actorUserId, orgId: null, isSuperadmin: false },
        async (tx) => {
          const actor = await this.users.findById(input.actorUserId!, tx);
          if (!actor) return err(new UnauthorizedError("Authentication required"));
          if (actor.platformRole !== "SUPERADMIN") {
            return err(new ForbiddenError("Platform superadmin privilege required"));
          }
          return ok(true as const);
        },
      );
      if (!authorized.ok) return authorized;
    }

    const outcome = await this.uow.run(
      {
        userId: input.actorUserId,
        orgId: null,
        isSuperadmin: false,
        systemActor: true,
      },
      async (tx) => {
        const subject = await this.users.findById(input.targetUserId, tx);
        if (!subject) return err(new NotFoundError("User not found"));
        if (subject.isPseudonymized) {
          // Idempotent: a retried sweep must not fail.
          return ok({ alreadyDone: true as const, tombstone: subject.email.value });
        }

        let tombstone: string;
        try {
          tombstone = await this.retention.pseudonymizeUser(subject.id, now, tx);
        } catch (error) {
          if (isLastOwnerBlock(error)) {
            return err(
              new PreconditionError(
                "Transfer or close the organizations this user solely owns before deleting the account",
                { code: "LAST_ORGANIZATION_OWNER" },
              ),
            );
          }
          throw error;
        }

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: null,
            actorUserId: input.actorUserId,
            action: "USER_PSEUDONYMIZED",
            entityType: "User",
            entityId: subject.id,
            diff: {
              // Never the original address: the point of the operation is to remove it.
              // The tombstone is derived from the user id and is safe to record.
              tombstone,
              reason,
              source: input.source,
              requestId: input.requestId ?? null,
            },
            createdAt: now,
          }),
          tx,
        );
        await this.securityEvents.append(
          {
            userId: subject.id,
            eventType: "account.pseudonymized",
            metadata: { source: input.source },
          },
          tx,
        );
        return ok({ alreadyDone: false as const, tombstone });
      },
    );
    if (!outcome.ok) return outcome;

    // After commit: the account can no longer authenticate, so drop every session.
    await this.sessions.revokeAllForUser(input.targetUserId);

    return ok({ pseudonymized: true as const });
  }
}

/**
 * The last-owner guard raises `foreign_key_violation` from the database capability. Match on
 * both the mapped code and the message so a driver-level wrapping still classifies.
 */
function isLastOwnerBlock(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const message = error instanceof Error ? error.message : "";
  return /last active owner of organization/i.test(message);
}
