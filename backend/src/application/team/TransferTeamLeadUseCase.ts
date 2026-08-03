import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

/**
 * Transfers team lead to an existing active team member.
 *
 * This is intentionally separate from leave/remove so the invariant "a lead must
 * transfer before leaving" has a real domain operation behind it.
 */
export class TransferTeamLeadUseCase {
  constructor(
    private readonly teams: TeamRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    teamId: string;
    targetUserId: string;
  }): Promise<Result<{ ok: true }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const team = await this.teams.findById(input.orgId, input.teamId, tx);
        if (!team) return err(new NotFoundError("Team not found"));
        if (team.rosterLocked) {
          return err(
            new PreconditionError("Team roster is locked", {
              code: "TEAM_ROSTER_LOCKED",
            }),
          );
        }
        const target = await this.teams.findMembership(input.teamId, input.targetUserId, tx);
        if (!target) return err(new NotFoundError("Target team member not found"));
        if (!target.participantId) {
          return err(new ForbiddenError("Target member is not an active challenge participant"));
        }

        const actorTeam = await this.teams.findMembership(input.teamId, input.actorUserId!, tx);
        const orgMember = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (
          !capabilityPolicy.allows("team:manage", {
            teamMembership: actorTeam,
            orgMembership: orgMember,
          })
        ) {
          return err(new ForbiddenError("Team lead or org admin required"));
        }

        const transferred = await this.teams.transferLead(
          input.teamId,
          input.targetUserId,
          now,
          tx,
        );
        if (!transferred) return err(new NotFoundError("Target team member not found"));
        return ok({ ok: true });
      },
    );
  }
}
