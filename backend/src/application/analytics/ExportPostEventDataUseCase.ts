import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";
import type { ExportJobStatusStore } from "./ExportJobStatusStore";

/**
 * Enqueues an async post-event export. Delivery is via email job —
 * never a multi-second synchronous GraphQL response.
 */
export class ExportPostEventDataUseCase {
  constructor(
    private readonly memberships: MembershipRepository,
    private readonly events: EventPublisher,
    private readonly statusStore: ExportJobStatusStore,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly statusTtlSeconds: number,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    challengeId?: string | null;
  }): Promise<Result<{ exportId: string; status: "QUEUED" }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));

    const exportId = this.ids.generate();
    const now = this.clock.now();
    const challengeId = input.challengeId ?? null;

    const auth = await this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const membership = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (
          !capabilityPolicy.allows("analytics:view", {
            orgMembership: membership,
          })
        ) {
          return err(new ForbiddenError("Admin role required"));
        }
        await this.events.publish(
          {
            type: "analytics.export",
            occurredAt: now,
            orgId: input.orgId,
            actorId: input.actorUserId,
            aggregateType: "Export",
            aggregateId: exportId,
            deduplicationKey: `analytics.export:${exportId}`,
            payload: {
              exportId,
              challengeId,
              requestedBy: input.actorUserId,
            },
          },
          tx,
        );
        return ok(true as const);
      },
    );
    if (!auth.ok) return auth;

    // Cache status is non-authoritative (outside DB tx is acceptable)
    await this.statusStore.set(
      {
        exportId,
        orgId: input.orgId,
        challengeId,
        status: "QUEUED",
        requestedBy: input.actorUserId,
        updatedAt: now.toISOString(),
      },
      this.statusTtlSeconds,
    );

    return ok({ exportId, status: "QUEUED" as const });
  }
}
