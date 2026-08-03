import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export interface LeaveOrgInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
}

export class LeaveOrgUseCase {
  constructor(
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: LeaveOrgInput): Promise<Result<{ ok: true }, DomainError>> {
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
        const membership = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (!membership || !membership.active) {
          return err(new NotFoundError("Membership not found"));
        }

        if (
          membership.role === "OWNER" &&
          (await this.memberships.countActiveOwners(input.orgId, tx)) <= 1
        ) {
          return err(
            new PreconditionError(
              "Sole owner cannot leave; transfer ownership first",
            ),
          );
        }

        await this.memberships.save(membership.deactivate(now), tx);

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "MEMBER_LEFT",
            entityType: "OrgMembership",
            entityId: membership.id,
            diff: { role: membership.role },
            createdAt: now,
          }),
          tx,
        );

        return ok({ ok: true });
      },
    );
  }
}
