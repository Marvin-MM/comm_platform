import type {
  SessionStore,
  SessionSummary,
} from "../../domain/identity/ports/SessionStore";
import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { SecurityEventWriter } from "../../domain/audit/ports/SecurityEventWriter";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export interface ListedSession extends SessionSummary {
  /** True for the session making the request, so a client can label "this device". */
  readonly current: boolean;
}

/** Device/session listing for the account owner (§9.1). */
export class ListMySessionsUseCase {
  constructor(private readonly sessions: SessionStore) {}

  async execute(input: {
    userId: string | null;
    currentSessionId: string | null;
  }): Promise<Result<ReadonlyArray<ListedSession>, DomainError>> {
    if (!input.userId) {
      return err(new UnauthorizedError("Authentication required"));
    }
    const currentReference = input.currentSessionId
      ? this.sessions.referenceFor(input.currentSessionId)
      : null;
    const summaries = await this.sessions.listForUser(input.userId);
    return ok(
      summaries.map((summary) => ({
        ...summary,
        current: summary.reference === currentReference,
      })),
    );
  }
}

/** Self-service revocation of one session (§9.1). */
export class RevokeMySessionUseCase {
  constructor(
    private readonly sessions: SessionStore,
    private readonly securityEvents: SecurityEventWriter,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: {
    userId: string | null;
    reference: string;
    currentSessionId: string | null;
    ipHash: string | null;
    userAgentHash: string | null;
  }): Promise<Result<{ revoked: true; wasCurrent: boolean }, DomainError>> {
    if (!input.userId) {
      return err(new UnauthorizedError("Authentication required"));
    }
    if (!/^[0-9a-f]{64}$/.test(input.reference)) {
      return err(new ValidationError("Invalid session reference"));
    }

    const wasCurrent =
      input.currentSessionId !== null &&
      this.sessions.referenceFor(input.currentSessionId) === input.reference;

    // Ownership is enforced inside the store, which returns false rather than revealing
    // whether the reference exists on another account.
    const revoked = await this.sessions.revokeByReference(
      input.userId,
      input.reference,
    );
    if (!revoked) {
      return err(new NotFoundError("Session not found"));
    }

    await this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      (tx) =>
        this.securityEvents.append(
          {
            userId: input.userId,
            eventType: "auth.session.revoked",
            ipHash: input.ipHash,
            userAgentHash: input.userAgentHash,
            metadata: { scope: "single", self: true, wasCurrent },
          },
          tx,
        ),
    );

    return ok({ revoked: true as const, wasCurrent });
  }
}

/**
 * Administrative revocation of every session for a user (§9.1).
 *
 * Platform privilege is re-read from persisted state by the caller's capability check; this
 * use case additionally verifies the actor's stored platform role rather than trusting a
 * flag carried on the request.
 */
export class AdminRevokeUserSessionsUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionStore,
    private readonly securityEvents: SecurityEventWriter,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    targetUserId: string;
    reason: string;
    requestId: string | null;
    ipHash: string | null;
    userAgentHash: string | null;
  }): Promise<Result<{ revoked: true }, DomainError>> {
    if (!input.actorUserId) {
      return err(new UnauthorizedError("Authentication required"));
    }
    const reason = input.reason.trim();
    if (reason.length < 3 || reason.length > 500) {
      return err(new ValidationError("reason must be 3–500 characters"));
    }

    const now = this.clock.now();

    const authorized = await this.uow.run(
      { userId: input.actorUserId, orgId: null, isSuperadmin: false },
      async (tx) => {
        const actor = await this.users.findById(input.actorUserId!, tx);
        if (!actor) return err(new UnauthorizedError("Authentication required"));
        if (actor.platformRole !== "SUPERADMIN" && actor.platformRole !== "SUPPORT") {
          return err(new ForbiddenError("Platform staff privilege required"));
        }
        return ok({ actorId: actor.id });
      },
    );
    if (!authorized.ok) return authorized;

    // Audit is written before the revocation so a failure cannot leave an unexplained
    // sign-out; the operation is idempotent, so a retry is harmless.
    //
    // `systemActor` is required because the security event belongs to the *target* user,
    // and `security_events_insert` only lets a caller write rows about themselves. The
    // actor's platform role was verified against persisted state above, so this is a
    // narrow, already-authorized elevation rather than a trusted request flag.
    await this.uow.run(
      { userId: input.actorUserId, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: null,
            actorUserId: input.actorUserId,
            action: "PLATFORM_USER_SESSIONS_REVOKED",
            entityType: "User",
            entityId: input.targetUserId,
            diff: {
              scope: "all",
              reason,
              requestId: input.requestId,
              source: "GRAPHQL",
            },
            createdAt: now,
          }),
          tx,
        );
        await this.securityEvents.append(
          {
            userId: input.targetUserId,
            eventType: "auth.session.revoked",
            ipHash: input.ipHash,
            userAgentHash: input.userAgentHash,
            metadata: {
              scope: "all",
              self: false,
              byPlatformStaff: true,
            },
          },
          tx,
        );
      },
    );

    await this.sessions.revokeAllForUser(input.targetUserId);
    return ok({ revoked: true as const });
  }
}
