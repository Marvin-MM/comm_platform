import type { ChallengeTrackRepository } from "../../domain/challenge/ports/ChallengeTrackRepository";
import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import { ChallengeTrack } from "../../domain/challenge/entities/ChallengeTrack";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";
import type { Challenge } from "../../domain/challenge/entities/Challenge";

function canEditTracks(challenge: Challenge, now: Date): boolean {
  return [
    "DRAFT",
    "UPCOMING",
    "REGISTRATION_OPEN",
    "REGISTRATION_CLOSED",
    "TEAM_FORMATION",
  ].includes(challenge.operationalPhase(now));
}

export class CreateChallengeTrackUseCase {
  constructor(
    private readonly tracks: ChallengeTrackRepository,
    private readonly challenges: ChallengeRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    challengeId: string;
    name: string;
    description?: string | null;
  }): Promise<Result<{ trackId: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const name = input.name.trim();
    if (name.length < 1) return err(new ValidationError("Track name required"));
    const now = this.clock.now();
    const trackId = this.ids.generate();

    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const actor = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (!capabilityPolicy.allows("challenge:manage", { orgMembership: actor })) {
          return err(new ForbiddenError("Admin role required"));
        }
        const challenge = await this.challenges.findById(
          input.orgId,
          input.challengeId,
          tx,
        );
        if (!challenge) return err(new NotFoundError("Challenge not found"));
        if (!canEditTracks(challenge, now)) {
          return err(
            new PreconditionError("Tracks only editable in DRAFT or PUBLISHED pre-open"),
          );
        }
        await this.tracks.save(
          ChallengeTrack.create({
            id: trackId,
            orgId: input.orgId,
            challengeId: input.challengeId,
            name,
            description: input.description ?? null,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        return ok({ trackId });
      },
    );
  }
}

export class UpdateChallengeTrackUseCase {
  constructor(
    private readonly tracks: ChallengeTrackRepository,
    private readonly challenges: ChallengeRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    trackId: string;
    name?: string;
    description?: string | null;
  }): Promise<Result<{ trackId: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const actor = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (!capabilityPolicy.allows("challenge:manage", { orgMembership: actor })) {
          return err(new ForbiddenError("Admin role required"));
        }
        const track = await this.tracks.findById(input.orgId, input.trackId, tx);
        if (!track) return err(new NotFoundError("Track not found"));
        const challenge = await this.challenges.findById(
          input.orgId,
          track.challengeId,
          tx,
        );
        if (!challenge || !canEditTracks(challenge, now)) {
          return err(new PreconditionError("Tracks not editable in this challenge state"));
        }
        await this.tracks.save(
          track.withDetails(
            {
              name: input.name?.trim(),
              description: input.description,
            },
            now,
          ),
          tx,
        );
        return ok({ trackId: track.id });
      },
    );
  }
}

export class DeleteChallengeTrackUseCase {
  constructor(
    private readonly tracks: ChallengeTrackRepository,
    private readonly challenges: ChallengeRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    trackId: string;
  }): Promise<Result<{ ok: true }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));

    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const actor = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (!capabilityPolicy.allows("challenge:manage", { orgMembership: actor })) {
          return err(new ForbiddenError("Admin role required"));
        }
        const track = await this.tracks.findById(input.orgId, input.trackId, tx);
        if (!track) return err(new NotFoundError("Track not found"));
        const challenge = await this.challenges.findById(
          input.orgId,
          track.challengeId,
          tx,
        );
        if (!challenge || !canEditTracks(challenge, this.clock.now())) {
          return err(new PreconditionError("Tracks not editable in this challenge state"));
        }
        await this.tracks.delete(input.orgId, input.trackId, tx);
        return ok({ ok: true });
      },
    );
  }
}
