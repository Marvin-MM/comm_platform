import type { OrgRepository } from "../../domain/organization/ports/OrgRepository";
import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import { OrgLifecycleStateMachine } from "../../domain/organization/state-machines/OrgLifecycleStateMachine";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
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
import { capabilityPolicy } from "../authorization/CapabilityPolicy";
import {
  OutboxEventTypes,
  type OutboxWriter,
} from "../../domain/shared-kernel/ports/OutboxWriter";
import { cacheInvalidation } from "../../shared/cache/cacheKeys";

export interface CloseOrgInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly reason: string;
  readonly requestId?: string | null;
}

/**
 * Retires an organization workspace permanently (§20.3).
 *
 * Terminal by design: reopening would resurrect the membership and invitation grants that
 * closure revokes. Published challenges and result snapshots are left intact — they are
 * historical record — but the organization drops out of the public catalog because every
 * public read policy requires `status = 'ACTIVE'`.
 */
export class CloseOrgUseCase {
  private readonly sm = new OrgLifecycleStateMachine();

  constructor(
    private readonly orgs: OrgRepository,
    private readonly users: UserRepository,
    private readonly audit: AuditLogWriter,
    private readonly outbox: OutboxWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: CloseOrgInput,
  ): Promise<Result<{ orgId: string; status: "CLOSED" }, DomainError>> {
    if (!input.actorUserId) {
      return err(new UnauthorizedError("Not authenticated"));
    }
    const reason = input.reason.trim();
    if (reason.length < 3 || reason.length > 500) {
      return err(new ValidationError("reason must be 3–500 characters"));
    }

    const now = this.clock.now();

    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const actor = await this.users.findById(input.actorUserId!, tx);
        if (
          !capabilityPolicy.allows("platform:organizations:review", {
            platformRole: actor?.platformRole ?? "USER",
          })
        ) {
          return err(new ForbiddenError("Platform organization review required"));
        }

        const org = await this.orgs.findById(input.orgId, tx);
        if (!org) return err(new NotFoundError("Organization not found"));
        if (org.status === "CLOSED") {
          // Idempotent: closure is terminal, so a retry is already satisfied.
          return ok({ orgId: org.id, status: "CLOSED" as const });
        }

        const transition = this.sm.transition(org.status, "CLOSED");
        if (!transition.ok) return transition;

        const updated = await this.orgs.updateStatusIf(
          org.id,
          ["PENDING_ACTIVATION", "ACTIVE", "SUSPENDED"],
          "CLOSED",
          reason,
          now,
          tx,
        );
        if (!updated) {
          return err(new NotFoundError("Organization could not be closed"));
        }

        // Revoke standing access. Membership rows are retained as history — audit entries
        // and rosters reference them — but must no longer authorize anything.
        await this.orgs.revokeAccessOnClosure(org.id, now, tx);

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: org.id,
            actorUserId: input.actorUserId,
            action: "ORG_CLOSED",
            entityType: "Organization",
            entityId: org.id,
            diff: {
              from: org.status,
              to: "CLOSED",
              reason,
              requestId: input.requestId ?? null,
            },
            createdAt: now,
          }),
          tx,
        );

        const owner = await this.users.findById(org.createdByUserId, tx);
        if (owner && !owner.isPseudonymized) {
          await this.outbox.append(
            {
              eventType: OutboxEventTypes.EMAIL_SEND,
              aggregateType: "Organization",
              aggregateId: org.id,
              orgId: org.id,
              actorUserId: input.actorUserId,
              deduplicationKey: `organization-closed-email:${org.id}`,
              payload: {
                to: owner.email.value,
                subject: "Your organization has been closed",
                html: "<p>Your organization workspace has been closed and is no longer accessible. Published results remain part of the public record. Contact support if you believe this is an error.</p>",
                text: "Your organization workspace has been closed and is no longer accessible. Published results remain part of the public record. Contact support if you believe this is an error.",
                tags: [{ name: "type", value: "org_closed" }],
              },
            },
            tx,
          );
        }

        await this.outbox.append(
          {
            eventType: OutboxEventTypes.CACHE_INVALIDATE,
            aggregateType: "Organization",
            aggregateId: org.id,
            orgId: org.id,
            actorUserId: input.actorUserId,
            deduplicationKey: `organization-closed-cache:${org.id}`,
            payload: {
              // Scope must be exactly "public": the cache-invalidation worker rejects any
              // other value, which previously dead-lettered every organization
              // lifecycle invalidation. Prefixes come from the canonical key module so the
              // namespaces cleared here are the ones the read paths actually populate.
              scope: "public",
              prefixes: [...cacheInvalidation.organizationChanged()],
              organizationId: org.id,
              reason: "closed",
            },
          },
          tx,
        );

        return ok({ orgId: org.id, status: "CLOSED" as const });
      },
    );
  }
}
