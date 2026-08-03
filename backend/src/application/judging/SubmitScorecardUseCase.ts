import type {
  JudgeAssignmentRepository,
  RubricRepository,
  ScorecardRepository,
} from "../../domain/judging/ports/JudgingPorts";
import type { SubmissionRepository } from "../../domain/submission/ports/SubmissionRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export class SubmitScorecardUseCase {
  constructor(
    private readonly scorecards: ScorecardRepository,
    private readonly rubrics: RubricRepository,
    private readonly judges: JudgeAssignmentRepository,
    private readonly submissions: SubmissionRepository,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    submissionId: string;
    overallComment?: string | null;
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
        const submission = await this.submissions.findById(input.orgId, input.submissionId, tx);
        if (!submission) return err(new NotFoundError("Submission not found"));
        const assignment = await this.judges.findEligibleAssignment(
          submission.challengeId,
          input.actorUserId!,
          submission.id,
          tx,
        );
        if (!assignment) {
          return err(
            new ForbiddenError("Not assigned as judge or conflict declared", {
              code: "JUDGE_NOT_ASSIGNED",
            }),
          );
        }

        const rubric = await this.rubrics.findByChallenge(input.orgId, submission.challengeId, tx);
        if (!rubric) return err(new NotFoundError("Rubric not defined"));
        const criteria = await this.rubrics.listCriteria(rubric.id, tx);
        if (criteria.length === 0) return err(new ValidationError("Rubric has no criteria"));

        const scorecard = await this.scorecards.upsertDraft(
          {
            id: this.ids.generate(),
            orgId: input.orgId,
            assignmentId: assignment.id,
            submissionId: submission.id,
            rubricId: rubric.id,
            judgeUserId: input.actorUserId!,
            at: now,
          },
          tx,
        );
        if (scorecard.finalized) {
          return err(
            new ConflictError("Scorecard already finalized", {
              code: "SCORECARD_ALREADY_FINALIZED",
            }),
          );
        }

        const scores = await this.scorecards.listCriterionScores(scorecard.id, tx);
        const scoredCriteria = new Set(scores.map((s) => s.criterionId));
        const missing = criteria.filter(
          (criterion) => criterion.required && !scoredCriteria.has(criterion.id),
        );
        if (missing.length > 0) {
          return err(
            new ValidationError("Required criteria are missing", {
              missingCriterionIds: missing.map((c) => c.id),
            }),
          );
        }

        const submitted = await this.scorecards.submit(
          scorecard.id,
          input.overallComment?.trim() ? input.overallComment.trim() : null,
          now,
          tx,
        );
        if (!submitted) {
          return err(
            new ConflictError("Scorecard already finalized", {
              code: "SCORECARD_ALREADY_FINALIZED",
            }),
          );
        }
        await this.judges.markCompleted(assignment.id, now, tx);

        await this.events.publish(
          {
            type: "leaderboard.recompute",
            occurredAt: now,
            orgId: input.orgId,
            actorId: input.actorUserId,
            aggregateType: "Challenge",
            aggregateId: submission.challengeId,
            deduplicationKey: `leaderboard.recompute:${submission.challengeId}:${scorecard.id}`,
            payload: { challengeId: submission.challengeId, scorecardId: scorecard.id },
          },
          tx,
        );

        return ok({ ok: true as const });
      },
    );
  }
}
