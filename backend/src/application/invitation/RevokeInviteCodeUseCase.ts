import type { InvitationRepository } from "../../domain/invitation/ports/InvitationRepository";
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
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export class RevokeInviteCodeUseCase {
  constructor(
    private readonly invitations: InvitationRepository,
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    actorUserId: string | null,
    orgId: string,
    codeId: string,
  ): Promise<Result<{ ok: true }, DomainError>> {
    if (!actorUserId) {
      return err(new UnauthorizedError("Not authenticated"));
    }
    const now = this.clock.now();

    return this.uow.run(
      { userId: actorUserId, orgId: orgId, isSuperadmin: false },
      async (tx) => {
        const actor = await this.memberships.findByOrgAndUser(orgId, actorUserId, tx);
        if (
          !capabilityPolicy.allows("organization:members:manage", {
            orgMembership: actor,
          })
        ) {
          return err(new ForbiddenError("Admin role required"));
        }
        const code = await this.invitations.findCodeById(orgId, codeId, tx);
        if (!code) {
          return err(new NotFoundError("Invitation code not found"));
        }
        if (code.revokedAt) {
          return ok({ ok: true });
        }
        await this.invitations.saveCode(code.revoke(now), tx);
        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId,
            actorUserId,
            action: "INVITE_CODE_REVOKED",
            entityType: "InvitationCode",
            entityId: codeId,
            diff: { codePrefix: code.codePrefix },
            createdAt: now,
          }),
          tx,
        );
        return ok({ ok: true });
      },
    );
  }
}
