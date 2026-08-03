import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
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

/**
 * Policy: leave blocked if team has a non-deleted submission.
 */
export class LeaveTeamUseCase {
  constructor(
    private readonly teams: TeamRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    teamId: string;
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
        const membership = await this.teams.findMembership(
          input.teamId,
          input.actorUserId!,
          tx,
        );
        if (!membership) return err(new NotFoundError("Not a team member"));

        if (await this.teams.hasSubmission(input.teamId, tx)) {
          return err(
            new PreconditionError(
              "Cannot leave team that has a submission; transfer ownership or withdraw first",
            ),
          );
        }

        const members = await this.teams.listMemberships(input.teamId, tx);
        if (members.length <= 1) {
          return err(new PreconditionError("Cannot leave the last member of a team"));
        }

        if (membership.role === "LEAD") {
          const otherLead = members.find(
            (m) => m.id !== membership.id && m.role === "LEAD",
          );
          if (!otherLead) {
            return err(
              new ForbiddenError("Promote another lead before leaving as sole lead"),
            );
          }
        }

        await this.teams.markMembershipLeft(input.teamId, input.actorUserId!, now, tx);
        return ok({ ok: true });
      },
    );
  }
}
