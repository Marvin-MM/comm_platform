import type {
  LeaderboardReadModel,
  RubricRepository,
  ScorecardRepository,
} from "../../domain/judging/ports/JudgingPorts";
import { LeaderboardEntry } from "../../domain/judging/entities/Judging";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import { NotFoundError } from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export class RecomputeLeaderboardUseCase {
  constructor(
    private readonly scorecards: ScorecardRepository,
    private readonly rubrics: RubricRepository,
    private readonly leaderboard: LeaderboardReadModel,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    orgId: string,
    challengeId: string,
  ): Promise<Result<{ entries: number }, DomainError>> {
    const now = this.clock.now();

    return this.uow.run(
      {
        userId: null,
        orgId,
        isSuperadmin: false,
        systemActor: true,
      },
      async (tx) => {
        const rubric = await this.rubrics.findByChallenge(orgId, challengeId, tx);
        if (!rubric) return err(new NotFoundError("Rubric not found"));
        const criteria = await this.rubrics.listCriteria(rubric.id, tx);
        const criterionById = new Map(criteria.map((criterion) => [criterion.id, criterion]));
        const totalWeight = criteria.reduce((sum, criterion) => sum + criterion.weight, 0);
        const allScores = await this.scorecards.listSubmittedScoresByChallenge(
          challengeId,
          rubric.id,
          tx,
        );

        const judgeTotals = new Map<string, { submissionId: string; total: number }>();
        for (const score of allScores) {
          const criterion = criterionById.get(score.criterionId);
          if (!criterion) continue;
          const range = criterion.maxScore - criterion.minimumScore;
          const normalized =
            range > 0
              ? ((score.score - criterion.minimumScore) / range) * criterion.weight
              : 0;
          const key = `${score.submissionId}:${score.judgeUserId}`;
          const existing = judgeTotals.get(key);
          judgeTotals.set(key, {
            submissionId: score.submissionId,
            total: (existing?.total ?? 0) + normalized,
          });
        }

        const bySubmission = new Map<string, number[]>();
        for (const judgeTotal of judgeTotals.values()) {
          const percentage =
            totalWeight > 0 ? (judgeTotal.total / totalWeight) * 100 : 0;
          const values = bySubmission.get(judgeTotal.submissionId) ?? [];
          values.push(percentage);
          bySubmission.set(judgeTotal.submissionId, values);
        }

        const ranked = [...bySubmission.entries()]
          .map(([submissionId, judgeScores]) => ({
            submissionId,
            totalScore:
              judgeScores.reduce((sum, score) => sum + score, 0) /
              judgeScores.length,
          }))
          .sort(
            (a, b) =>
              b.totalScore - a.totalScore ||
              a.submissionId.localeCompare(b.submissionId),
          );
        const entries = ranked.map(({ submissionId, totalScore }, index) =>
          LeaderboardEntry.create({
            id: this.ids.generate(),
            orgId,
            challengeId,
            submissionId,
            totalScore: Math.round(totalScore * 10_000) / 10_000,
            rank: index + 1,
            computedAt: now,
          }),
        );

        await this.leaderboard.replaceEntries(orgId, challengeId, entries, tx);
        return ok({ entries: entries.length });
      },
    );
  }
}
