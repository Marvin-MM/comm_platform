import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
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

/**
 * Remove a team member (team lead or org admin).
 * Blocked if team has a submission (same ownership safety as leave).
 */
export class RemoveTeamMemberUseCase {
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
        const orgMember = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        const actorTeam = await this.teams.findMembership(
          input.teamId,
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

        const target = await this.teams.findMembership(
          input.teamId,
          input.targetUserId,
          tx,
        );
        if (!target) return err(new NotFoundError("Team membership not found"));

        if (await this.teams.hasSubmission(input.teamId, tx)) {
          return err(
            new PreconditionError("Cannot remove members while team has a submission"),
          );
        }

        const members = await this.teams.listMemberships(input.teamId, tx);
        if (members.length <= 1) {
          return err(new PreconditionError("Cannot remove the last team member"));
        }

        await this.teams.markMembershipRemoved(input.teamId, input.targetUserId, now, tx);
        return ok({ ok: true });
      },
    );
  }
}
