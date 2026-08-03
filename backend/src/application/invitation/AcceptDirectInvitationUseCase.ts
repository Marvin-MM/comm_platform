import type { InvitationRepository } from "../../domain/invitation/ports/InvitationRepository";
import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { OrgRepository } from "../../domain/organization/ports/OrgRepository";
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
import { hashToken } from "../../shared/crypto/tokenHash";

/**
 * Policy: invited email must match authenticated user's verified email (case-normalized).
 */
export class AcceptDirectInvitationUseCase {
  constructor(
    private readonly invitations: InvitationRepository,
    private readonly users: UserRepository,
    private readonly orgs: OrgRepository,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    actorUserId: string | null,
    rawToken: string,
  ): Promise<Result<{ orgId: string; alreadyMember: boolean }, DomainError>> {
    if (!actorUserId) {
      return err(new UnauthorizedError("Not authenticated"));
    }
    const tokenHash = hashToken(rawToken);
    const invite = await this.invitations.findDirectByTokenHash(tokenHash);
    if (!invite) {
      return err(new NotFoundError("Invitation not found"));
    }

    const now = this.clock.now();

    return this.uow.run(
      {
        userId: actorUserId,
        orgId: invite.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const user = await this.users.findById(actorUserId, tx);
        if (!user) {
          return err(new UnauthorizedError("Not authenticated"));
        }
        if (!user.isEmailVerified) {
          return err(new PreconditionError("Email verification required"));
        }
        if (user.email.value !== invite.email) {
          return err(
            new ForbiddenError(
              "Invitation email does not match authenticated user email",
            ),
          );
        }

        const org = await this.orgs.findById(invite.orgId, tx);
        if (!org?.isOperational) {
          return err(new PreconditionError("Organization is not operational"));
        }

        const accepted = await this.invitations.tryAcceptDirectByTokenHash(
          tokenHash,
          user.id,
          this.ids.generate(),
          now,
          tx,
        );
        if (!accepted) {
          return err(new NotFoundError("Invitation expired, revoked, or already used"));
        }

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: invite.orgId,
            actorUserId: user.id,
            action: "DIRECT_INVITE_ACCEPTED",
            entityType: "OrgMembership",
            entityId: accepted.membershipId,
            diff: {
              role: accepted.invite.role,
              inviteId: accepted.invite.id,
              alreadyMember: accepted.alreadyMember,
            },
            createdAt: now,
          }),
          tx,
        );

        return ok({
          orgId: invite.orgId,
          alreadyMember: accepted.alreadyMember,
        });
      },
    );
  }
}
