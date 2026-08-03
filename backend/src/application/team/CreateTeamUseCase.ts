import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { ParticipationRepository } from "../../domain/participation/ports/ParticipationRepository";
import type { QuotaEnforcer } from "../../domain/shared-kernel/ports/QuotaEnforcer";
import { Team, TeamMembership } from "../../domain/team/entities/Team";
import { phaseAllowsTeamFormation } from "../../domain/challenge/entities/ChallengePhase";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export class CreateTeamUseCase {
  constructor(
    private readonly teams: TeamRepository,
    private readonly challenges: ChallengeRepository,
    private readonly participation: ParticipationRepository,
    private readonly quotas: QuotaEnforcer,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    challengeId: string;
    name: string;
  }): Promise<Result<{ teamId: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const name = input.name.trim();
    if (name.length < 2) return err(new ValidationError("Team name too short"));
    const now = this.clock.now();
    const teamId = this.ids.generate();

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const challenge = await this.challenges.findById(
          input.orgId,
          input.challengeId,
          tx,
        );
        if (!challenge) return err(new NotFoundError("Challenge not found"));

        // Approved challenge participant is sufficient; public competitors need not be org staff.
        const participant = await this.participation.findParticipant(
          input.challengeId,
          input.actorUserId!,
          tx,
        );
        if (!participant?.isActive) {
          return err(
            new ForbiddenError(
              "Approved challenge participation required (register first)",
              { code: "PARTICIPANT_NOT_APPROVED" },
            ),
          );
        }

        const phase = challenge.operationalPhase(now);
        if (!phaseAllowsTeamFormation(phase)) {
          return err(
            new PreconditionError("Team formation is not open", {
              code: "CHALLENGE_NOT_OPEN",
              phase,
            }),
          );
        }

        if (!challenge.allowMultipleTeams) {
          const existing = await this.teams.findUserTeamInChallenge(
            input.challengeId,
            input.actorUserId!,
            tx,
          );
          if (existing) {
            return err(new ConflictError("Already on a team for this challenge"));
          }
        }

        const quota = await this.quotas.assertWithinLimit(
          {
            resource: "teams_per_challenge",
            orgId: input.orgId,
            challengeId: input.challengeId,
          },
          tx,
        );
        if (!quota.ok) return quota;

        const team = Team.create({
          id: teamId,
          orgId: input.orgId,
          challengeId: input.challengeId,
          name,
          slug: null,
          description: null,
          publicVisible: challenge.visibility === "PUBLIC",
          maxMembers: challenge.maxTeamSize,
          leadParticipantId: participant.id,
          status: "FORMING",
          version: 1,
          roundId: null,
          trackId: null,
          createdAt: now,
          updatedAt: now,
        });
        await this.teams.save(team, tx);
        const added = await this.teams.tryAddMember(
          TeamMembership.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            teamId,
            participantId: participant.id,
            participantUserId: input.actorUserId!,
            role: "LEAD",
            status: "ACTIVE",
            version: 1,
            joinedAt: now,
            leftAt: null,
            createdAt: now,
          }),
          challenge.maxTeamSize,
          tx,
        );
        if (!added) return err(new ConflictError("Could not add team lead"));
        return ok({ teamId });
      },
    );
  }
}
