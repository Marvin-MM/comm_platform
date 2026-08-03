import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { OrgRole } from "../../domain/organization/entities/OrgMembership";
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

export interface ChangeMemberRoleInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly targetUserId: string;
  readonly newRole: OrgRole;
}

export class ChangeMemberRoleUseCase {
  constructor(
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: ChangeMemberRoleInput,
  ): Promise<Result<{ userId: string; role: OrgRole }, DomainError>> {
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
          !capabilityPolicy.allows("organization:roles:manage", {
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
          input.newRole !== "OWNER" &&
          (await this.memberships.countActiveOwners(input.orgId, tx)) <= 1
        ) {
          return err(
            new PreconditionError("Cannot demote the last remaining owner"),
          );
        }

        if (
          input.actorUserId === input.targetUserId &&
          target.role === "OWNER" &&
          input.newRole !== "OWNER" &&
          (await this.memberships.countActiveOwners(input.orgId, tx)) <= 1
        ) {
          return err(new PreconditionError("Cannot self-demote the last owner"));
        }

        const previous = target.role;
        const updated = target.withRole(input.newRole, now);
        await this.memberships.save(updated, tx);

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "MEMBER_ROLE_CHANGED",
            entityType: "OrgMembership",
            entityId: target.id,
            diff: {
              userId: input.targetUserId,
              from: previous,
              to: input.newRole,
            },
            createdAt: now,
          }),
          tx,
        );

        return ok({ userId: input.targetUserId, role: input.newRole });
      },
    );
  }
}
