import type { InvitationRepository } from "../../domain/invitation/ports/InvitationRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { OrgRepository } from "../../domain/organization/ports/OrgRepository";
import {
  InvitationCode,
  type InviteRole,
} from "../../domain/invitation/entities/InvitationCode";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  PreconditionError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";
import { generateSecureToken, hashToken } from "../../shared/crypto/tokenHash";

export interface CreateInviteCodeInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly maxUses: number;
  readonly expiresAt?: Date | null;
  readonly role?: InviteRole;
}

export interface CreateInviteCodeOutput {
  readonly id: string;
  readonly code: string;
  readonly codePrefix: string;
}

export class CreateInviteCodeUseCase {
  constructor(
    private readonly invitations: InvitationRepository,
    private readonly memberships: MembershipRepository,
    private readonly orgs: OrgRepository,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: CreateInviteCodeInput,
  ): Promise<Result<CreateInviteCodeOutput, DomainError>> {
    if (!input.actorUserId) {
      return err(new UnauthorizedError("Not authenticated"));
    }
    if (input.maxUses < 1 || input.maxUses > 10_000) {
      return err(new ValidationError("maxUses must be between 1 and 10000"));
    }

    const rawCode = generateSecureToken(24);
    const codeHash = hashToken(rawCode);
    const codePrefix = rawCode.slice(0, 8);
    const now = this.clock.now();
    const id = this.ids.generate();
    const role = input.role ?? "COMMUNITY_MEMBER";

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
        const org = await this.orgs.findById(input.orgId, tx);
        if (!org?.isOperational) {
          return err(new PreconditionError("Organization is not operational"));
        }

        const code = InvitationCode.create({
          id,
          orgId: input.orgId,
          codeHash,
          codePrefix,
          role,
          maxUses: input.maxUses,
          usesCount: 0,
          expiresAt: input.expiresAt ?? null,
          revokedAt: null,
          createdById: input.actorUserId!,
          createdAt: now,
          updatedAt: now,
        });
        await this.invitations.saveCode(code, tx);

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "INVITE_CODE_CREATED",
            entityType: "InvitationCode",
            entityId: id,
            diff: { maxUses: input.maxUses, role, codePrefix },
            createdAt: now,
          }),
          tx,
        );

        return ok({ id, code: rawCode, codePrefix });
      },
    );
  }
}
