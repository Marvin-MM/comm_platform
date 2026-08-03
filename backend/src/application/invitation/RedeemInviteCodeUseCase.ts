import type { InvitationRepository } from "../../domain/invitation/ports/InvitationRepository";
import type { OrgRepository } from "../../domain/organization/ports/OrgRepository";
import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ConflictError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { hashToken } from "../../shared/crypto/tokenHash";

export interface RedeemInviteCodeInput {
  readonly actorUserId: string | null;
  readonly code: string;
}

/**
 * Atomic redemption: conditional uses_count increment; membership create/reactivate is idempotent.
 */
export class RedeemInviteCodeUseCase {
  constructor(
    private readonly invitations: InvitationRepository,
    private readonly orgs: OrgRepository,
    private readonly users: UserRepository,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: RedeemInviteCodeInput,
  ): Promise<Result<{ orgId: string; membershipId: string; alreadyMember: boolean }, DomainError>> {
    if (!input.actorUserId) {
      return err(new UnauthorizedError("Not authenticated"));
    }

    const codeHash = hashToken(input.code);
    const now = this.clock.now();

    // Lookup without org context first (code hash is unique globally)
    const preview = await this.invitations.findCodeByHash(codeHash);
    if (!preview) {
      return err(new NotFoundError("Invitation code not found"));
    }

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: preview.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const user = await this.users.findById(input.actorUserId!, tx);
        if (!user) {
          return err(new UnauthorizedError("Not authenticated"));
        }
        if (!user.isEmailVerified) {
          return err(
            new PreconditionError("Email verification required to join an organization"),
          );
        }

        const org = await this.orgs.findById(preview.orgId, tx);
        if (!org?.isOperational) {
          return err(new PreconditionError("Organization is not operational"));
        }

        const redemption = await this.invitations.redeemCode(
          {
            codeHash,
            userId: user.id,
            membershipId: this.ids.generate(),
            now,
          },
          tx,
        );
        if (!redemption) {
          return err(new ConflictError("Invitation code is expired, revoked, or exhausted"));
        }

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: preview.orgId,
            actorUserId: user.id,
            action: "INVITE_CODE_REDEEMED",
            entityType: "OrgMembership",
            entityId: redemption.membershipId,
            diff: {
              codeId: preview.id,
              role: redemption.role,
              alreadyMember: redemption.alreadyMember,
            },
            createdAt: now,
          }),
          tx,
        );

        return ok({
          orgId: redemption.orgId,
          membershipId: redemption.membershipId,
          alreadyMember: redemption.alreadyMember,
        });
      },
    );
  }
}
