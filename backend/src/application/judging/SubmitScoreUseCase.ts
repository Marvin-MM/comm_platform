import type {
  JudgeAssignmentRepository,
  ScorecardRepository,
  ScoreRepository,
} from "../../domain/judging/ports/JudgingPorts";
import type { RubricRepository } from "../../domain/judging/ports/JudgingPorts";
import type { SubmissionRepository } from "../../domain/submission/ports/SubmissionRepository";
import { CriterionScore, Score } from "../../domain/judging/entities/Judging";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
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

/**
 * Deterministic upsert — concurrent score submissions never create duplicate rows.
 */
export class SubmitScoreUseCase {
  constructor(
    private readonly scores: ScoreRepository,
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
    criterionId: string;
    value: number;
    comment?: string | null;
  }): Promise<Result<{ ok: true }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    if (!Number.isFinite(input.value) || input.value < 0) {
      return err(new ValidationError("Invalid score value"));
    }
    const now = this.clock.now();

    const result = await this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const submission = await this.submissions.findById(
          input.orgId,
          input.submissionId,
          tx,
        );
        if (!submission) {
          return err(
            new ForbiddenError("Judge is not assigned to this submission", {
              code: "JUDGE_NOT_ASSIGNED",
            }),
          );
        }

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

        const rubric = await this.rubrics.findByChallenge(
          input.orgId,
          submission.challengeId,
          tx,
        );
        if (!rubric) return err(new NotFoundError("Rubric not defined"));
        const criteria = await this.rubrics.listCriteria(rubric.id, tx);
        const criterion = criteria.find((c) => c.id === input.criterionId);
        if (!criterion) return err(new NotFoundError("Criterion not found"));
        if (
          input.value < criterion.minimumScore ||
          input.value > criterion.maxScore
        ) {
          return err(
            new ValidationError(
              `Score must be between ${criterion.minimumScore} and ${criterion.maxScore}`,
            ),
          );
        }
        const scale = 10 ** criterion.precision;
        if (Math.abs(input.value * scale - Math.round(input.value * scale)) > 1e-8) {
          return err(
            new ValidationError(
              `Score supports at most ${criterion.precision} decimal places`,
            ),
          );
        }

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

        const savedCriterion = await this.scorecards.upsertCriterionScore(
          CriterionScore.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            scorecardId: scorecard.id,
            criterionId: input.criterionId,
            score: input.value,
            comment: input.comment ?? null,
            version: 1,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        if (!savedCriterion) {
          return err(
            new ConflictError("Scorecard already finalized", {
              code: "SCORECARD_ALREADY_FINALIZED",
            }),
          );
        }

        await this.scores.upsert(
          Score.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            submissionId: input.submissionId,
            criterionId: input.criterionId,
            judgeId: input.actorUserId!,
            value: input.value,
            comment: input.comment ?? null,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );

        await this.events.publish(
          {
            type: "leaderboard.recompute",
            occurredAt: now,
            orgId: input.orgId,
            actorId: input.actorUserId,
            aggregateType: "Challenge",
            aggregateId: submission.challengeId,
            deduplicationKey: `leaderboard.recompute:${submission.challengeId}:${now.getTime()}`,
            payload: { challengeId: submission.challengeId },
          },
          tx,
        );

        return ok({ ok: true as const });
      },
    );

    return result;
  }
}
