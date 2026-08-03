import { describe, expect, test } from "bun:test";
import {
  combineJudgeScores,
  mean,
  median,
  normalizePerJudge,
  rankSubmissions,
  round,
  scoreCard,
  standardDeviation,
  trimmedMean,
  type CriterionWeighting,
} from "../../../../src/domain/judging/services/ScoreAggregation";
import {
  DEFAULT_JUDGING_POLICY,
  validateJudgingPolicyRules,
  type JudgingPolicyRules,
} from "../../../../src/domain/judging/entities/JudgingPolicy";

function rules(overrides: Partial<JudgingPolicyRules> = {}): JudgingPolicyRules {
  return { ...DEFAULT_JUDGING_POLICY, ...overrides };
}

const criteria: ReadonlyArray<CriterionWeighting> = [
  { id: "impact", minimumScore: 0, maxScore: 10, weight: 3, required: true },
  { id: "craft", minimumScore: 0, maxScore: 10, weight: 1, required: true },
];

describe("scoreCard", () => {
  test("weights criteria by the rubric and normalises to 0–100", () => {
    // impact 10/10 × 3 + craft 0/10 × 1 = 3 of 4 weight → 75.
    const result = scoreCard(
      criteria,
      new Map([
        ["impact", 10],
        ["craft", 0],
      ]),
      rules(),
    );
    expect(result?.value).toBeCloseTo(75, 10);
  });

  test("MEAN ignores rubric weights and treats criteria equally", () => {
    const result = scoreCard(
      criteria,
      new Map([
        ["impact", 10],
        ["craft", 0],
      ]),
      rules({ method: "MEAN" }),
    );
    // Equal weighting of the same scores gives 50, not 75.
    expect(result?.value).toBeCloseTo(50, 10);
  });

  test("honours a criterion's own minimum when normalising", () => {
    const shifted: CriterionWeighting[] = [
      { id: "only", minimumScore: 5, maxScore: 10, weight: 1, required: true },
    ];
    // A score of 5 is the floor of this criterion, not a middling result.
    expect(scoreCard(shifted, new Map([["only", 5]]), rules())?.value).toBe(0);
    expect(scoreCard(shifted, new Map([["only", 10]]), rules())?.value).toBe(100);
    expect(scoreCard(shifted, new Map([["only", 7.5]]), rules())?.value).toBe(50);
  });

  test("INCOMPLETE refuses to score a card missing a required criterion", () => {
    const result = scoreCard(criteria, new Map([["impact", 10]]), rules());
    expect(result).toBeNull();
  });

  test("TREAT_AS_MINIMUM scores the omission as zero and keeps its weight", () => {
    const result = scoreCard(
      criteria,
      new Map([["impact", 10]]),
      rules({ missingScoreTreatment: "TREAT_AS_MINIMUM" }),
    );
    // The missing craft criterion still consumes its weight: 3 of 4 → 75.
    expect(result?.value).toBeCloseTo(75, 10);
    expect(result?.missingRequired).toEqual(["craft"]);
  });

  test("IGNORE drops the criterion from the denominator too", () => {
    const result = scoreCard(
      criteria,
      new Map([["impact", 10]]),
      rules({ missingScoreTreatment: "IGNORE" }),
    );
    // Only impact participates, and it is full marks → 100.
    expect(result?.value).toBeCloseTo(100, 10);
  });

  test("a zero-range criterion cannot contribute or divide by zero", () => {
    const degenerate: CriterionWeighting[] = [
      { id: "flat", minimumScore: 5, maxScore: 5, weight: 1, required: false },
      { id: "real", minimumScore: 0, maxScore: 10, weight: 1, required: false },
    ];
    const result = scoreCard(
      degenerate,
      new Map([
        ["flat", 5],
        ["real", 10],
      ]),
      rules(),
    );
    expect(Number.isFinite(result?.value ?? NaN)).toBe(true);
  });

  test("a card with no criteria at all scores zero rather than NaN", () => {
    expect(scoreCard([], new Map(), rules())?.value).toBe(0);
  });
});

describe("combineJudgeScores", () => {
  const values = [10, 20, 30, 100];

  test("WEIGHTED_MEAN and MEAN combine judges by plain mean", () => {
    expect(combineJudgeScores(values, rules())).toBe(40);
    expect(combineJudgeScores(values, rules({ method: "MEAN" }))).toBe(40);
  });

  test("MEDIAN is robust to a single outlier", () => {
    expect(combineJudgeScores(values, rules({ method: "MEDIAN" }))).toBe(25);
  });

  test("TRIMMED_MEAN discards the extremes", () => {
    const trimmed = combineJudgeScores(
      [0, 40, 50, 60, 100],
      rules({ method: "TRIMMED_MEAN", trimFraction: 0.2 }),
    );
    // 20% of 5 values floors to 1 from each end, leaving 40/50/60.
    expect(trimmed).toBe(50);
  });

  test("no values combine to zero rather than NaN", () => {
    expect(combineJudgeScores([], rules())).toBe(0);
    expect(combineJudgeScores([], rules({ method: "MEDIAN" }))).toBe(0);
  });
});

describe("statistics helpers", () => {
  test("median handles even and odd counts", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  test("trimmedMean degrades to a mean when there is too little to trim", () => {
    // Trimming 1 from each end of 2 values would leave nothing.
    expect(trimmedMean([10, 20], 0.4)).toBe(15);
    expect(trimmedMean([10, 20, 30], 0)).toBe(20);
  });

  test("standardDeviation of a constant series is zero", () => {
    expect(standardDeviation([5, 5, 5])).toBe(0);
    expect(standardDeviation([5])).toBe(0);
  });

  test("round respects the configured precision", () => {
    expect(round(1.23456789, 4)).toBe(1.2346);
    expect(round(1.23456789, 0)).toBe(1);
    expect(round(1.5, 0)).toBe(2);
  });

  test("mean of nothing is zero", () => {
    expect(mean([])).toBe(0);
  });
});

describe("normalizePerJudge", () => {
  test("lifts a harsh judge and lowers a lenient one", () => {
    const cards = [
      { submissionId: "a", judgeUserId: "harsh", value: 10 },
      { submissionId: "b", judgeUserId: "harsh", value: 20 },
      { submissionId: "a", judgeUserId: "lenient", value: 80 },
      { submissionId: "b", judgeUserId: "lenient", value: 90 },
    ];
    const normalized = normalizePerJudge(cards);

    const harshA = normalized.find(
      (c) => c.judgeUserId === "harsh" && c.submissionId === "a",
    )!;
    const lenientA = normalized.find(
      (c) => c.judgeUserId === "lenient" && c.submissionId === "a",
    )!;
    // Both judges ranked b above a; after correction their scores for a converge.
    expect(harshA.value).toBeGreaterThan(10);
    expect(lenientA.value).toBeLessThan(80);
    expect(Math.abs(harshA.value - lenientA.value)).toBeLessThan(1);
  });

  test("a judge with one card is left untouched", () => {
    const cards = [
      { submissionId: "a", judgeUserId: "solo", value: 10 },
      { submissionId: "a", judgeUserId: "other", value: 90 },
      { submissionId: "b", judgeUserId: "other", value: 50 },
    ];
    const normalized = normalizePerJudge(cards);
    // No dispersion to measure from a single card, so no correction is invented.
    expect(normalized.find((c) => c.judgeUserId === "solo")!.value).toBe(10);
  });

  test("a judge who scored everything identically is left untouched", () => {
    const cards = [
      { submissionId: "a", judgeUserId: "flat", value: 50 },
      { submissionId: "b", judgeUserId: "flat", value: 50 },
      { submissionId: "a", judgeUserId: "other", value: 10 },
      { submissionId: "b", judgeUserId: "other", value: 90 },
    ];
    const normalized = normalizePerJudge(cards);
    for (const card of normalized.filter((c) => c.judgeUserId === "flat")) {
      // Dividing by a zero deviation is meaningless, not an opportunity to guess.
      expect(card.value).toBe(50);
    }
  });

  test("normalised values stay inside the reportable range", () => {
    const cards = [
      { submissionId: "a", judgeUserId: "j1", value: 0 },
      { submissionId: "b", judgeUserId: "j1", value: 100 },
      { submissionId: "a", judgeUserId: "j2", value: 49 },
      { submissionId: "b", judgeUserId: "j2", value: 51 },
    ];
    for (const card of normalizePerJudge(cards)) {
      expect(card.value).toBeGreaterThanOrEqual(0);
      expect(card.value).toBeLessThanOrEqual(100);
    }
  });

  test("no dispersion overall leaves every card untouched", () => {
    const cards = [
      { submissionId: "a", judgeUserId: "j1", value: 50 },
      { submissionId: "b", judgeUserId: "j2", value: 50 },
    ];
    expect(normalizePerJudge(cards)).toEqual(cards);
  });
});

describe("rankSubmissions", () => {
  test("orders by score and assigns dense ranks", () => {
    const entries = rankSubmissions(
      [
        { submissionId: "low", values: [10], disqualified: false },
        { submissionId: "high", values: [90], disqualified: false },
        { submissionId: "mid", values: [50], disqualified: false },
      ],
      rules(),
    );
    expect(entries.map((e) => e.submissionId)).toEqual(["high", "mid", "low"]);
    expect(entries.map((e) => e.rank)).toEqual([1, 2, 3]);
  });

  test("ties break deterministically by submission id", () => {
    const entries = rankSubmissions(
      [
        { submissionId: "bbb", values: [50], disqualified: false },
        { submissionId: "aaa", values: [50], disqualified: false },
      ],
      rules(),
    );
    expect(entries.map((e) => e.submissionId)).toEqual(["aaa", "bbb"]);
  });

  test("a configured tie-break rule is applied before the id fallback", () => {
    const entries = rankSubmissions(
      [
        { submissionId: "aaa", values: [50], disqualified: false },
        { submissionId: "bbb", values: [50, 50, 50], disqualified: false },
      ],
      rules({
        tieBreakSequence: [
          "AGGREGATE_SCORE_DESC",
          "JUDGE_COUNT_DESC",
          "SUBMISSION_ID_ASC",
        ],
      }),
    );
    // Equal scores, but bbb was reviewed by more judges.
    expect(entries.map((e) => e.submissionId)).toEqual(["bbb", "aaa"]);
  });

  test("EXCLUDE omits disqualified submissions entirely", () => {
    const entries = rankSubmissions(
      [
        { submissionId: "clean", values: [50], disqualified: false },
        { submissionId: "cheat", values: [99], disqualified: true },
      ],
      rules(),
    );
    expect(entries.map((e) => e.submissionId)).toEqual(["clean"]);
  });

  test("RANK_LAST keeps them visible but below every eligible entry", () => {
    const entries = rankSubmissions(
      [
        { submissionId: "clean", values: [10], disqualified: false },
        { submissionId: "cheat", values: [99], disqualified: true },
      ],
      rules({ disqualificationHandling: "RANK_LAST" }),
    );
    // The top raw score does not buy a disqualified submission a better rank.
    expect(entries.map((e) => e.submissionId)).toEqual(["clean", "cheat"]);
    expect(entries[1]!.disqualified).toBe(true);
    expect(entries[1]!.finalist).toBe(false);
  });

  test("finalistCount marks only the top N", () => {
    const entries = rankSubmissions(
      [
        { submissionId: "a", values: [90], disqualified: false },
        { submissionId: "b", values: [80], disqualified: false },
        { submissionId: "c", values: [70], disqualified: false },
      ],
      rules({ finalistCount: 2 }),
    );
    expect(entries.map((e) => e.finalist)).toEqual([true, true, false]);
  });

  test("a null finalistCount makes every ranked entry a finalist", () => {
    const entries = rankSubmissions(
      [
        { submissionId: "a", values: [90], disqualified: false },
        { submissionId: "b", values: [80], disqualified: false },
      ],
      rules({ finalistCount: null }),
    );
    expect(entries.every((e) => e.finalist)).toBe(true);
  });

  test("scores are rounded to the configured precision", () => {
    const entries = rankSubmissions(
      [{ submissionId: "a", values: [1 / 3, 2 / 3], disqualified: false }],
      rules({ decimalPlaces: 2 }),
    );
    expect(entries[0]!.aggregateScore).toBe(0.5);

    const coarse = rankSubmissions(
      [{ submissionId: "a", values: [33.333, 33.334], disqualified: false }],
      rules({ decimalPlaces: 0 }),
    );
    expect(coarse[0]!.aggregateScore).toBe(33);
  });

  test("tie-break data records what the ordering depended on", () => {
    const entries = rankSubmissions(
      [{ submissionId: "a", values: [10, 50, 90], disqualified: false }],
      rules(),
    );
    expect(entries[0]!.tieBreakData).toMatchObject({
      submissionId: "a",
      judgeCount: 3,
      highestSingleScore: 90,
      lowestSingleScore: 10,
      medianScore: 50,
    });
  });

  test("ranking is stable across repeated runs", () => {
    const input = [
      { submissionId: "a", values: [50], disqualified: false },
      { submissionId: "b", values: [50], disqualified: false },
      { submissionId: "c", values: [50], disqualified: false },
    ];
    const first = rankSubmissions(input, rules()).map((e) => e.submissionId);
    const second = rankSubmissions([...input].reverse(), rules()).map(
      (e) => e.submissionId,
    );
    // A published ranking must not depend on the order rows came back from the database.
    expect(first).toEqual(second);
  });
});

describe("validateJudgingPolicyRules", () => {
  test("accepts the default", () => {
    expect(validateJudgingPolicyRules(DEFAULT_JUDGING_POLICY)).toEqual([]);
  });

  test("rejects a tie-break sequence that is not total", () => {
    const issues = validateJudgingPolicyRules(
      rules({ tieBreakSequence: ["AGGREGATE_SCORE_DESC"] }),
    );
    expect(issues.map((i) => i.code)).toContain("TIE_BREAK_SEQUENCE_NOT_TOTAL");
  });

  test("rejects a duplicated tie-break rule", () => {
    const issues = validateJudgingPolicyRules(
      rules({
        tieBreakSequence: [
          "AGGREGATE_SCORE_DESC",
          "AGGREGATE_SCORE_DESC",
          "SUBMISSION_ID_ASC",
        ],
      }),
    );
    expect(issues.map((i) => i.code)).toContain("TIE_BREAK_SEQUENCE_DUPLICATED");
  });

  test("rejects a trim fraction that would discard everything", () => {
    const issues = validateJudgingPolicyRules(
      rules({ method: "TRIMMED_MEAN", trimFraction: 0.5 }),
    );
    expect(issues.map((i) => i.code)).toContain("TRIM_FRACTION_OUT_OF_RANGE");
  });

  test("rejects a trim fraction on a method that does not trim", () => {
    const issues = validateJudgingPolicyRules(
      rules({ method: "MEDIAN", trimFraction: 0.1 }),
    );
    expect(issues.map((i) => i.code)).toContain(
      "TRIM_FRACTION_REQUIRES_TRIMMED_MEAN",
    );
  });

  test("rejects out-of-range judge minimums and precision", () => {
    expect(
      validateJudgingPolicyRules(rules({ minimumCompletedJudges: 0 })).map(
        (i) => i.code,
      ),
    ).toContain("MINIMUM_JUDGES_OUT_OF_RANGE");
    expect(
      validateJudgingPolicyRules(rules({ decimalPlaces: 11 })).map((i) => i.code),
    ).toContain("DECIMAL_PLACES_OUT_OF_RANGE");
  });

  test("rejects a finalist count below one", () => {
    expect(
      validateJudgingPolicyRules(rules({ finalistCount: 0 })).map((i) => i.code),
    ).toContain("FINALIST_COUNT_OUT_OF_RANGE");
  });
});
