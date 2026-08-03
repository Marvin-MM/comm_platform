import type { SubmissionRepository } from "../../domain/submission/ports/SubmissionRepository";
import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import { Submission } from "../../domain/submission/entities/Submission";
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

/**
 * Deadline + OPEN status checked inside the same transaction as the insert.
 */
export class CreateSubmissionUseCase {
  constructor(
    private readonly submissions: SubmissionRepository,
    private readonly teams: TeamRepository,
    private readonly challenges: ChallengeRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    teamId: string;
    title: string;
    summary?: string | null;
    techStack?: ReadonlyArray<string>;
    repoUrl?: string | null;
    deckUrl?: string | null;
    demoVideoUrl?: string | null;
    trackId?: string | null;
  }): Promise<Result<{ submissionId: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const title = input.title.trim();
    if (title.length < 2) return err(new ValidationError("Title required"));
    const now = this.clock.now();
    const id = this.ids.generate();

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const team = await this.teams.findById(input.orgId, input.teamId, tx);
        if (!team) return err(new NotFoundError("Team not found"));
        const membership = await this.teams.findMembership(
          team.id,
          input.actorUserId!,
          tx,
        );
        if (!membership) return err(new ForbiddenError("Not a team member"));

        const challenge = await this.challenges.findByIdForUpdate(
          input.orgId,
          team.challengeId,
          tx,
        );
        if (!challenge) return err(new NotFoundError("Challenge not found"));
        if (!challenge.acceptsSubmissions(now)) {
          return err(
            new PreconditionError("Challenge is not open for submissions or deadline passed"),
          );
        }

        const existing = await this.submissions.findByTeam(
          team.challengeId,
          team.id,
          tx,
        );
        if (existing) {
          return err(new ConflictError("Team already has a submission"));
        }

        const submission = Submission.create({
          id,
          orgId: input.orgId,
          challengeId: team.challengeId,
          teamId: team.id,
          trackId: input.trackId ?? null,
          roundId: null,
          title,
          summary: input.summary ?? null,
          techStack: input.techStack ?? [],
          repoUrl: input.repoUrl ?? null,
          deckUrl: input.deckUrl ?? null,
          demoVideoUrl: input.demoVideoUrl ?? null,
          status: "DRAFT",
          version: 1,
          currentRevisionNumber: 0,
          locked: false,
          submittedAt: null,
          lockedAt: null,
          reopenedAt: null,
          createdAt: now,
          updatedAt: now,
        });
        await this.submissions.save(submission, tx);
        return ok({ submissionId: id });
      },
    );
  }
}
