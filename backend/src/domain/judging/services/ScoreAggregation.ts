import type {
  JudgingPolicyRules,
  TieBreakRule,
} from "../entities/JudgingPolicy";

/**
 * Pure score aggregation (§16.4).
 *
 * Every policy dimension is applied here and nowhere else, so the rules that produced a
 * ranking are exactly the rules recorded in the published snapshot.
 */

export interface CardScore {
  readonly submissionId: string;
  readonly judgeUserId: string;
  /** Normalised 0–100 score for this judge's card, after criterion weighting. */
  readonly value: number;
}

export interface AggregatedEntry {
  readonly submissionId: string;
  readonly aggregateScore: number;
  readonly judgeCount: number;
  readonly disqualified: boolean;
  readonly finalist: boolean;
  readonly rank: number;
  readonly tieBreakData: Readonly<Record<string, unknown>>;
}

export interface CriterionWeighting {
  readonly id: string;
  readonly minimumScore: number;
  readonly maxScore: number;
  readonly weight: number;
  readonly required: boolean;
}

/**
 * Reduces one scorecard to a single 0–100 value.
 *
 * Each criterion score is placed on its own [minimum, maximum] range, weighted, and summed;
 * the total is divided by the participating weight so the result is comparable across
 * rubrics with different weight totals.
 *
 * `MEAN` differs from `WEIGHTED_MEAN` only here: it treats every criterion as equally
 * important, ignoring the rubric's weights. The other two methods weight identically to
 * `WEIGHTED_MEAN` and differ in how *judges* are combined.
 *
 * Returns `null` when the card cannot be scored under the policy — a required criterion is
 * missing and the treatment is `INCOMPLETE`.
 */
export function scoreCard(
  criteria: ReadonlyArray<CriterionWeighting>,
  scoresByCriterion: ReadonlyMap<string, number>,
  rules: JudgingPolicyRules,
): { value: number; missingRequired: ReadonlyArray<string> } | null {
  const equalWeights = rules.method === "MEAN";
  let weightedTotal = 0;
  let participatingWeight = 0;
  const missingRequired: string[] = [];

  for (const criterion of criteria) {
    const weight = equalWeights ? 1 : criterion.weight;
    const range = criterion.maxScore - criterion.minimumScore;
    const raw = scoresByCriterion.get(criterion.id);

    if (raw === undefined) {
      if (criterion.required) {
        missingRequired.push(criterion.id);
        if (rules.missingScoreTreatment === "INCOMPLETE") {
          // Caller decides whether to treat this as blocking; the card has no valid value.
          continue;
        }
      }
      if (rules.missingScoreTreatment === "TREAT_AS_MINIMUM") {
        // Contributes 0 on a [0,1] normalised scale, but still consumes its weight, so an
        // omission drags the score down rather than being silently forgiven.
        participatingWeight += weight;
        continue;
      }
      // IGNORE (and non-required omissions): the criterion leaves the denominator too, so
      // the remaining criteria are re-normalised over the weight that actually applied.
      continue;
    }

    if (range > 0) {
      weightedTotal += ((raw - criterion.minimumScore) / range) * weight;
    }
    participatingWeight += weight;
  }

  if (missingRequired.length > 0 && rules.missingScoreTreatment === "INCOMPLETE") {
    return null;
  }
  const value =
    participatingWeight > 0 ? (weightedTotal / participatingWeight) * 100 : 0;
  return { value, missingRequired };
}

/**
 * Rescales each judge's card values to zero mean and unit variance, then maps back onto a
 * 0–100 scale centred on the overall mean.
 *
 * Corrects for systematically harsh or lenient judges. Applied only when the active policy
 * explicitly selects `Z_SCORE` — §16.4 forbids inventing silent normalization.
 *
 * A judge with fewer than two cards, or zero variance across their cards, is left untouched:
 * there is no dispersion to correct and dividing by a zero deviation would be meaningless.
 */
export function normalizePerJudge(
  cards: ReadonlyArray<CardScore>,
): ReadonlyArray<CardScore> {
  const byJudge = new Map<string, CardScore[]>();
  for (const card of cards) {
    const list = byJudge.get(card.judgeUserId) ?? [];
    list.push(card);
    byJudge.set(card.judgeUserId, list);
  }

  const overallMean = mean(cards.map((c) => c.value));
  const overallDeviation = standardDeviation(cards.map((c) => c.value));
  if (overallDeviation === 0) {
    return cards;
  }

  const normalized: CardScore[] = [];
  for (const [, judgeCards] of byJudge) {
    const judgeMean = mean(judgeCards.map((c) => c.value));
    const judgeDeviation = standardDeviation(judgeCards.map((c) => c.value));
    for (const card of judgeCards) {
      if (judgeCards.length < 2 || judgeDeviation === 0) {
        normalized.push(card);
        continue;
      }
      const z = (card.value - judgeMean) / judgeDeviation;
      // Clamped so an extreme outlier cannot push a score outside the reportable range.
      const rescaled = clamp(overallMean + z * overallDeviation, 0, 100);
      normalized.push({ ...card, value: rescaled });
    }
  }
  return normalized;
}

/** Combines one submission's card values according to the policy's method. */
export function combineJudgeScores(
  values: ReadonlyArray<number>,
  rules: JudgingPolicyRules,
): number {
  if (values.length === 0) return 0;
  switch (rules.method) {
    case "MEDIAN":
      return median(values);
    case "TRIMMED_MEAN":
      return trimmedMean(values, rules.trimFraction);
    case "MEAN":
    case "WEIGHTED_MEAN":
      // Criterion weighting already happened per card; judges combine by plain mean.
      return mean(values);
  }
}

export interface SubmissionAggregate {
  readonly submissionId: string;
  readonly values: ReadonlyArray<number>;
  readonly disqualified: boolean;
}

/**
 * Ranks submissions under the policy: combine, round, order by the tie-break sequence, then
 * assign ranks and finalist flags.
 */
export function rankSubmissions(
  aggregates: ReadonlyArray<SubmissionAggregate>,
  rules: JudgingPolicyRules,
): ReadonlyArray<AggregatedEntry> {
  const scored = aggregates
    .filter(
      (aggregate) =>
        !aggregate.disqualified || rules.disqualificationHandling === "RANK_LAST",
    )
    .map((aggregate) => {
      const sorted = [...aggregate.values].sort((a, b) => a - b);
      return {
        submissionId: aggregate.submissionId,
        disqualified: aggregate.disqualified,
        judgeCount: aggregate.values.length,
        aggregateScore: round(
          combineJudgeScores(aggregate.values, rules),
          rules.decimalPlaces,
        ),
        highest: sorted.length > 0 ? sorted[sorted.length - 1]! : 0,
        lowest: sorted.length > 0 ? sorted[0]! : 0,
        medianScore: round(median(aggregate.values), rules.decimalPlaces),
      };
    });

  scored.sort((a, b) => {
    // A disqualified entry that is still shown always sorts below every eligible one,
    // regardless of its score, before any tie-break rule applies.
    if (a.disqualified !== b.disqualified) {
      return a.disqualified ? 1 : -1;
    }
    for (const rule of rules.tieBreakSequence) {
      const delta = compareByRule(rule, a, b);
      if (delta !== 0) return delta;
    }
    return 0;
  });

  return scored.map((entry, index) => {
    const rank = index + 1;
    return {
      submissionId: entry.submissionId,
      aggregateScore: entry.aggregateScore,
      judgeCount: entry.judgeCount,
      disqualified: entry.disqualified,
      // A disqualified entry is never a finalist even when it is still displayed.
      finalist:
        !entry.disqualified &&
        (rules.finalistCount === null || rank <= rules.finalistCount),
      rank,
      // Records the values the ordering actually depended on, so a published ranking can be
      // re-derived and defended without recomputing from raw scores.
      tieBreakData: {
        submissionId: entry.submissionId,
        judgeCount: entry.judgeCount,
        highestSingleScore: entry.highest,
        lowestSingleScore: entry.lowest,
        medianScore: entry.medianScore,
        appliedSequence: [...rules.tieBreakSequence],
      },
    };
  });
}

interface ComparableEntry {
  readonly submissionId: string;
  readonly aggregateScore: number;
  readonly judgeCount: number;
  readonly highest: number;
  readonly lowest: number;
  readonly medianScore: number;
}

function compareByRule(
  rule: TieBreakRule,
  a: ComparableEntry,
  b: ComparableEntry,
): number {
  switch (rule) {
    case "AGGREGATE_SCORE_DESC":
      return b.aggregateScore - a.aggregateScore;
    case "JUDGE_COUNT_DESC":
      return b.judgeCount - a.judgeCount;
    case "HIGHEST_SINGLE_SCORE_DESC":
      return b.highest - a.highest;
    case "LOWEST_SINGLE_SCORE_DESC":
      return b.lowest - a.lowest;
    case "MEDIAN_SCORE_DESC":
      return b.medianScore - a.medianScore;
    case "SUBMISSION_ID_ASC":
      return a.submissionId.localeCompare(b.submissionId);
  }
}

export function mean(values: ReadonlyArray<number>): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function median(values: ReadonlyArray<number>): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1]! + sorted[middle]!) / 2
    : sorted[middle]!;
}

/**
 * Mean after discarding `fraction` of the values from each end.
 *
 * The trim count is floored, and never allowed to empty the set: with too few values to
 * trim symmetrically this degrades to a plain mean rather than returning nothing.
 */
export function trimmedMean(
  values: ReadonlyArray<number>,
  fraction: number,
): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const trim = Math.floor(sorted.length * fraction);
  if (trim === 0 || sorted.length - 2 * trim <= 0) {
    return mean(sorted);
  }
  return mean(sorted.slice(trim, sorted.length - trim));
}

export function standardDeviation(values: ReadonlyArray<number>): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  const variance =
    values.reduce((sum, value) => sum + (value - m) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

export function round(value: number, decimalPlaces: number): number {
  const factor = 10 ** decimalPlaces;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
