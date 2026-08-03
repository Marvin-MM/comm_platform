import type { MatchmakingRepository } from "../../domain/team/ports/MatchmakingRepository";
import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { ParticipationRepository } from "../../domain/participation/ports/ParticipationRepository";
import {
  MatchmakingPost,
  type MatchmakingAvailability,
  type MatchmakingKind,
  type RemotePreference,
} from "../../domain/team/entities/MatchmakingPost";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export class PostMatchmakingListingUseCase {
  constructor(
    private readonly posts: MatchmakingRepository,
    private readonly teams: TeamRepository,
    private readonly memberships: MembershipRepository,
    private readonly participation: ParticipationRepository,
    private readonly challenges: ChallengeRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    challengeId: string;
    kind: MatchmakingKind;
    title: string;
    body: string;
    skills?: ReadonlyArray<string>;
    openRoles?: ReadonlyArray<string>;
    teamId?: string | null;
    timezone?: string | null;
    availability?: MatchmakingAvailability | null;
    languages?: ReadonlyArray<string>;
    remotePreference?: RemotePreference | null;
    trackId?: string | null;
  }): Promise<Result<{ postId: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const title = input.title.trim();
    if (title.length < 2) return err(new ValidationError("Title required"));
    if (input.kind === "TEAM" && !input.teamId) {
      return err(new ValidationError("teamId required for TEAM listings"));
    }

    const now = this.clock.now();
    const postId = this.ids.generate();

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const member = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        const participant = await this.participation.findParticipant(
          input.challengeId,
          input.actorUserId!,
          tx,
        );
        if (
          !capabilityPolicy.allows("matchmaking:manage", {
            orgMembership: member,
            participant,
          })
        ) {
          return err(
            new ForbiddenError(
              "Active challenge participation or organizer access required",
            ),
          );
        }

        const challenge = await this.challenges.findById(
          input.orgId,
          input.challengeId,
          tx,
        );
        if (!challenge) return err(new NotFoundError("Challenge not found"));

        if (input.kind === "TEAM" && input.teamId) {
          const tm = await this.teams.findMembership(input.teamId, input.actorUserId!, tx);
          if (!tm) return err(new ForbiddenError("Must be a team member to post recruiting"));
        }

        await this.posts.save(
          MatchmakingPost.create({
            id: postId,
            orgId: input.orgId,
            challengeId: input.challengeId,
            authorId: input.actorUserId!,
            teamId: input.kind === "TEAM" ? (input.teamId ?? null) : null,
            kind: input.kind,
            title,
            body: input.body,
            skills: input.skills ?? [],
            openRoles: input.openRoles ?? [],
            active: true,
            timezone: input.timezone ?? null,
            availability: input.availability ?? null,
            languages: input.languages ?? [],
            remotePreference: input.remotePreference ?? null,
            trackId: input.trackId ?? null,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );

        return ok({ postId });
      },
    );
  }
}
