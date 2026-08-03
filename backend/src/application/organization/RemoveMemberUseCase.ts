import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export interface RemoveMemberInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly targetUserId: string;
}

export class RemoveMemberUseCase {
  constructor(
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: RemoveMemberInput,
  ): Promise<Result<{ userId: string }, DomainError>> {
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
        const actor = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (
          !capabilityPolicy.allows("organization:members:manage", {
            orgMembership: actor,
          })
        ) {
          return err(new ForbiddenError("Admin role required"));
        }

        const target = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.targetUserId,
          tx,
        );
        if (!target || !target.active) {
          return err(new NotFoundError("Membership not found"));
        }

        if (
          target.role === "OWNER" &&
          (await this.memberships.countActiveOwners(input.orgId, tx)) <= 1
        ) {
          return err(new PreconditionError("Cannot remove the last remaining owner"));
        }

        await this.memberships.save(target.deactivate(now, "REMOVED"), tx);

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "MEMBER_REMOVED",
            entityType: "OrgMembership",
            entityId: target.id,
            diff: {
              userId: input.targetUserId,
              role: target.role,
            },
            createdAt: now,
          }),
          tx,
        );

        return ok({ userId: input.targetUserId });
      },
    );
  }
}
