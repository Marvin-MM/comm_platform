import type { OrgRepository } from "../../domain/organization/ports/OrgRepository";
import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import { OrgLifecycleStateMachine } from "../../domain/organization/state-machines/OrgLifecycleStateMachine";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import {
  OutboxEventTypes,
  type OutboxWriter,
} from "../../domain/shared-kernel/ports/OutboxWriter";
import { cacheInvalidation } from "../../shared/cache/cacheKeys";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export interface ActivateOrgInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly reason?: string | null;
}

/**
 * Idempotent activation: duplicate calls return success without double audit.
 */
export class ActivateOrgUseCase {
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
    input: ActivateOrgInput,
  ): Promise<Result<{ orgId: string; status: string; alreadyActive: boolean }, DomainError>> {
    if (!input.actorUserId) {
      return err(new UnauthorizedError("Not authenticated"));
    }

    const now = this.clock.now();

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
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
        if (!org) {
          return err(new NotFoundError("Organization not found"));
        }

        if (org.status === "ACTIVE") {
          return ok({ orgId: org.id, status: "ACTIVE", alreadyActive: true });
        }

        const transition = this.sm.transition(org.status, "ACTIVE");
        if (!transition.ok) {
          return transition;
        }

        const updated = await this.orgs.updateStatusIf(
          org.id,
          ["PENDING_ACTIVATION", "SUSPENDED"],
          "ACTIVE",
          input.reason ?? null,
          now,
          tx,
        );
        if (!updated) {
          // Race: another concurrent activation won
          const latest = await this.orgs.findById(org.id, tx);
          if (latest?.status === "ACTIVE") {
            return ok({ orgId: org.id, status: "ACTIVE", alreadyActive: true });
          }
          return err(new NotFoundError("Organization could not be activated"));
        }

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: org.id,
            actorUserId: input.actorUserId,
            action: "ORG_ACTIVATED",
            entityType: "Organization",
            entityId: org.id,
            diff: {
              from: org.status,
              to: "ACTIVE",
              reason: input.reason ?? null,
            },
            createdAt: now,
          }),
          tx,
        );

        const owner = await this.users.findById(org.createdByUserId, tx);
        if (owner) {
          await this.outbox.append(
            {
              eventType: OutboxEventTypes.EMAIL_SEND,
              aggregateType: "Organization",
              aggregateId: org.id,
              orgId: org.id,
              actorUserId: input.actorUserId,
              payload: {
                to: owner.email.value,
                subject: "Your organization has been activated",
                html: "<p>Your organization is now active and operational.</p>",
                text: "Your organization is now active and operational.",
                tags: [{ name: "type", value: "org_activated" }],
              },
              deduplicationKey: `organization-activated-email:${org.id}:${now.toISOString()}`,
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
            payload: {
              // Scope must be exactly "public": the cache-invalidation worker rejects any
              // other value, which previously dead-lettered every organization
              // lifecycle invalidation. Prefixes come from the canonical key module so the
              // namespaces cleared here are the ones the read paths actually populate.
              scope: "public",
              prefixes: [...cacheInvalidation.organizationChanged()],
              organizationId: org.id,
              reason: "activated",
            },
            deduplicationKey: `organization-activated-cache:${org.id}:${now.toISOString()}`,
          },
          tx,
        );
        return ok({ orgId: org.id, status: "ACTIVE", alreadyActive: false });
      },
    );
  }
}
