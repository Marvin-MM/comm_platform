import { describe, expect, test } from "bun:test";
import { prepareResults } from "../../../../src/application/judging/PrepareResultsUseCase";
import {
  CriterionScore,
  Rubric,
  RubricCriterion,
  Scorecard,
} from "../../../../src/domain/judging/entities/Judging";

const now = new Date("2026-07-29T12:00:00Z");

describe("result preparation", () => {
  test("produces a deterministic weighted preview with real judge counts", () => {
    const rubric = Rubric.create({
      id: "rubric",
      orgId: "org",
      challengeId: "challenge",
      roundId: "round",
      versionNumber: 2,
      status: "ACTIVE",
      name: "Final",
      createdByUserId: "admin",
      activatedAt: now,
      retiredAt: null,
      createdAt: now,
      updatedAt: now,
    });
    const criterion = RubricCriterion.create({
      id: "criterion",
      orgId: "org",
      rubricId: rubric.id,
      name: "Impact",
      description: null,
      minimumScore: 0,
      maxScore: 10,
      precision: 0,
      required: true,
      weight: 1,
      sortOrder: 1,
      createdAt: now,
    });
    const card = Scorecard.create({
      id: "card",
      orgId: "org",
      assignmentId: "assignment",
      submissionId: "submission",
      rubricId: rubric.id,
      judgeUserId: "judge",
      status: "SUBMITTED",
      overallComment: null,
      submittedAt: now,
      reopenedAt: null,
      version: 2,
      createdAt: now,
      updatedAt: now,
    });
    const score = CriterionScore.create({
      id: "score",
      orgId: "org",
      scorecardId: card.id,
      criterionId: criterion.id,
      score: 8,
      comment: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    const result = prepareResults(
      rubric,
      [criterion],
      [{ card, scores: [score] }],
      [
        {
          id: "assignment",
          orgId: "org",
          challengeId: "challenge",
          userId: "judge",
          submissionId: "submission",
          status: "COMPLETED",
          conflictStatus: "NO_CONFLICT",
          conflictReason: null,
          createdAt: now,
        },
      ],
    );
    expect(result.ready).toBe(true);
    expect(result.entries).toHaveLength(1);
    const entry = result.entries[0]!;
    // The default policy reproduces the pre-Gate-4 arithmetic exactly.
    expect(entry.submissionId).toBe("submission");
    expect(entry.rank).toBe(1);
    expect(entry.aggregateScore).toBe(80);
    expect(entry.judgeCount).toBe(1);
    expect(entry.disqualified).toBe(false);
    // No finalist cut configured, so every ranked entry is a finalist.
    expect(entry.finalist).toBe(true);
    // Tie-break data now records the values the ordering depended on, so a published
    // ranking can be re-derived without recomputing from raw scores.
    expect(entry.tieBreakData).toMatchObject({
      submissionId: "submission",
      judgeCount: 1,
      appliedSequence: ["AGGREGATE_SCORE_DESC", "SUBMISSION_ID_ASC"],
    });
    expect(result.policy).toMatchObject({
      source: "DEFAULT",
      method: "WEIGHTED_MEAN",
      minimumCompletedJudges: 1,
      judgeNormalization: "NONE",
    });
    expect(result.rubricSnapshot.versionNumber).toBe(2);
  });

  test("reports incomplete assignments and refuses an empty result", () => {
    const rubric = Rubric.create({
      id: "rubric",
      orgId: "org",
      challengeId: "challenge",
      roundId: "round",
      versionNumber: 1,
      status: "ACTIVE",
      name: "Final",
      createdByUserId: "admin",
      activatedAt: now,
      retiredAt: null,
      createdAt: now,
      updatedAt: now,
    });
    const result = prepareResults(rubric, [], [], [
      {
        id: "assignment",
        orgId: "org",
        challengeId: "challenge",
        userId: "judge",
        submissionId: "submission",
        status: "ASSIGNED",
        conflictStatus: "NO_CONFLICT",
        conflictReason: null,
        createdAt: now,
      },
    ]);
    expect(result.ready).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual([
      "RUBRIC_EMPTY",
      "ASSIGNMENT_INCOMPLETE",
      "NO_FINALIZED_SCORECARDS",
    ]);
  });
});
