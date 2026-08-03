import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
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

export class ArchiveChallengeUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    actorUserId: string | null,
    orgId: string,
    challengeId: string,
  ): Promise<Result<{ status: string }, DomainError>> {
    if (!actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    return this.uow.run(
      { userId: actorUserId, orgId: orgId, isSuperadmin: false },
      async (tx) => {
        const actor = await this.memberships.findByOrgAndUser(orgId, actorUserId, tx);
        if (
          !capabilityPolicy.allows("challenge:manage", {
            orgMembership: actor,
          })
        ) {
          return err(new ForbiddenError("Admin role required"));
        }
        const challenge = await this.challenges.findById(orgId, challengeId, tx);
        if (!challenge) return err(new NotFoundError("Challenge not found"));
        if (challenge.administrativeStatus === "ARCHIVED") {
          return ok({ status: "ARCHIVED" });
        }
        await this.challenges.save(
          challenge.withAdministrativeStatus("ARCHIVED", now),
          tx,
        );
        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId,
            actorUserId,
            action: "CHALLENGE_ARCHIVED",
            entityType: "Challenge",
            entityId: challengeId,
            diff: { from: challenge.administrativeStatus, to: "ARCHIVED" },
            createdAt: now,
          }),
          tx,
        );
        return ok({ status: "ARCHIVED" });
      },
    );
  }
}
