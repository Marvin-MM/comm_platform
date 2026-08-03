import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { Submission } from "../../domain/submission/entities/Submission";
import type { SubmissionRepository } from "../../domain/submission/ports/SubmissionRepository";
import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  type DomainError,
} from "../../domain/shared-kernel/errors/DomainError";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export class GetTeamSubmissionUseCase {
  constructor(
    private readonly submissions: SubmissionRepository,
    private readonly teams: TeamRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly teamId: string;
  }): Promise<Result<Submission | null, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const team = await this.teams.findById(input.orgId, input.teamId, tx);
        if (!team) return err(new NotFoundError("Team not found"));
        const [teamMembership, orgMembership] = await Promise.all([
          this.teams.findMembership(team.id, input.actorUserId!, tx),
          this.memberships.findByOrgAndUser(
            input.orgId,
            input.actorUserId!,
            tx,
          ),
        ]);
        if (
          !capabilityPolicy.allows("submission:edit", { teamMembership }) &&
          !capabilityPolicy.allows("submission:override", { orgMembership })
        ) {
          return err(new ForbiddenError("Team submission access denied"));
        }
        return ok(
          await this.submissions.findByTeam(
            team.challengeId,
            team.id,
            tx,
          ),
        );
      },
    );
  }
}
