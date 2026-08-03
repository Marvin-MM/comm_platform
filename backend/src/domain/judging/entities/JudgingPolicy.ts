/**
 * Versioned judging aggregation policy (§16.4).
 *
 * Every dimension of how scores become a ranking is explicit and frozen into the published
 * result snapshot, so a result can be reconstructed and defended after the fact. §16.4 is
 * emphatic that normalization must never be invented silently — hence `judgeNormalization`
 * being an explicit, opt-in field rather than a heuristic.
 */

/** How per-judge card scores combine into one submission score. */
export type JudgingMethod = "WEIGHTED_MEAN" | "MEAN" | "MEDIAN" | "TRIMMED_MEAN";

/** What to do when a submitted scorecard omits a required criterion. */
export type MissingScoreTreatment = "INCOMPLETE" | "TREAT_AS_MINIMUM" | "IGNORE";

/** Correction for systematically harsh or lenient judges. Never applied implicitly. */
export type JudgeNormalization = "NONE" | "Z_SCORE";

export type DisqualificationHandling = "EXCLUDE" | "RANK_LAST";

export type JudgingPolicyStatus = "DRAFT" | "ACTIVE" | "RETIRED";

/**
 * Ordered tie-break rules. `SUBMISSION_ID_ASC` is the terminal rule in every valid
 * sequence: it is total, so ranking is always deterministic.
 */
export type TieBreakRule =
  | "AGGREGATE_SCORE_DESC"
  | "JUDGE_COUNT_DESC"
  | "HIGHEST_SINGLE_SCORE_DESC"
  | "LOWEST_SINGLE_SCORE_DESC"
  | "MEDIAN_SCORE_DESC"
  | "SUBMISSION_ID_ASC";

export const TIE_BREAK_RULES: ReadonlyArray<TieBreakRule> = [
  "AGGREGATE_SCORE_DESC",
  "JUDGE_COUNT_DESC",
  "HIGHEST_SINGLE_SCORE_DESC",
  "LOWEST_SINGLE_SCORE_DESC",
  "MEDIAN_SCORE_DESC",
  "SUBMISSION_ID_ASC",
];

export interface JudgingPolicyRules {
  readonly method: JudgingMethod;
  /** Fraction trimmed from each end for TRIMMED_MEAN; 0 for every other method. */
  readonly trimFraction: number;
  readonly minimumCompletedJudges: number;
  readonly missingScoreTreatment: MissingScoreTreatment;
  readonly judgeNormalization: JudgeNormalization;
  readonly tieBreakSequence: ReadonlyArray<TieBreakRule>;
  readonly decimalPlaces: number;
  readonly disqualificationHandling: DisqualificationHandling;
  /** Null means every ranked submission is a finalist. */
  readonly finalistCount: number | null;
  /**
   * Hide team and participant identity from judges while scoring (§25.2).
   *
   * Part of the policy rather than a challenge setting because it is a scoring rule: it has to
   * be fixed before judging starts and provable afterwards, which is exactly the property the
   * policy's DRAFT → ACTIVE → RETIRED governance already provides. Enforcement is server-side
   * in the read path — a client-side blind is not a blind.
   */
  readonly blindJudging: boolean;
}

export interface JudgingPolicyProps extends JudgingPolicyRules {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly roundId: string;
  readonly versionNumber: number;
  readonly status: JudgingPolicyStatus;
  readonly createdByUserId: string;
  readonly activatedAt: Date | null;
  readonly retiredAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * The policy applied when a challenge round has none configured.
 *
 * Chosen to reproduce the pre-Gate-4 hard-coded behaviour byte for byte, so introducing
 * configurability changes no existing result. Publication still requires an explicit policy
 * only where an organizer has created one; absence means "the documented default".
 */
export const DEFAULT_JUDGING_POLICY: JudgingPolicyRules = {
  method: "WEIGHTED_MEAN",
  trimFraction: 0,
  minimumCompletedJudges: 1,
  missingScoreTreatment: "INCOMPLETE",
  judgeNormalization: "NONE",
  tieBreakSequence: ["AGGREGATE_SCORE_DESC", "SUBMISSION_ID_ASC"],
  decimalPlaces: 4,
  disqualificationHandling: "EXCLUDE",
  finalistCount: null,
  // Default off: turning it on silently would change what existing judges can see mid-round.
  blindJudging: false,
};

export class JudgingPolicy {
  private constructor(private readonly props: JudgingPolicyProps) {}

  static create(props: JudgingPolicyProps): JudgingPolicy {
    return new JudgingPolicy(props);
  }

  get id() {
    return this.props.id;
  }
  get orgId() {
    return this.props.orgId;
  }
  get challengeId() {
    return this.props.challengeId;
  }
  get roundId() {
    return this.props.roundId;
  }
  get versionNumber() {
    return this.props.versionNumber;
  }
  get status() {
    return this.props.status;
  }
  get createdByUserId() {
    return this.props.createdByUserId;
  }
  get activatedAt() {
    return this.props.activatedAt;
  }
  get isActive() {
    return this.props.status === "ACTIVE";
  }

  get rules(): JudgingPolicyRules {
    return {
      method: this.props.method,
      trimFraction: this.props.trimFraction,
      minimumCompletedJudges: this.props.minimumCompletedJudges,
      missingScoreTreatment: this.props.missingScoreTreatment,
      judgeNormalization: this.props.judgeNormalization,
      tieBreakSequence: this.props.tieBreakSequence,
      decimalPlaces: this.props.decimalPlaces,
      disqualificationHandling: this.props.disqualificationHandling,
      finalistCount: this.props.finalistCount,
      blindJudging: this.props.blindJudging,
    };
  }

  withActivated(at: Date): JudgingPolicy {
    return new JudgingPolicy({
      ...this.props,
      status: "ACTIVE",
      activatedAt: at,
      updatedAt: at,
    });
  }

  withRetired(at: Date): JudgingPolicy {
    return new JudgingPolicy({
      ...this.props,
      status: "RETIRED",
      retiredAt: at,
      updatedAt: at,
    });
  }

  toProps(): JudgingPolicyProps {
    return this.props;
  }
}

/**
 * Validates a proposed rule set.
 *
 * The database enforces the same invariants, but rejecting here yields a structured domain
 * error instead of a constraint violation surfacing through GraphQL.
 */
export function validateJudgingPolicyRules(
  rules: JudgingPolicyRules,
): ReadonlyArray<{ code: string; message: string }> {
  const issues: Array<{ code: string; message: string }> = [];

  if (
    !Number.isInteger(rules.minimumCompletedJudges) ||
    rules.minimumCompletedJudges < 1 ||
    rules.minimumCompletedJudges > 100
  ) {
    issues.push({
      code: "MINIMUM_JUDGES_OUT_OF_RANGE",
      message: "minimumCompletedJudges must be an integer between 1 and 100",
    });
  }
  if (
    !Number.isInteger(rules.decimalPlaces) ||
    rules.decimalPlaces < 0 ||
    rules.decimalPlaces > 10
  ) {
    issues.push({
      code: "DECIMAL_PLACES_OUT_OF_RANGE",
      message: "decimalPlaces must be an integer between 0 and 10",
    });
  }
  if (rules.trimFraction < 0 || rules.trimFraction >= 0.5) {
    issues.push({
      code: "TRIM_FRACTION_OUT_OF_RANGE",
      // Trimming half from each end would discard every value.
      message: "trimFraction must be at least 0 and less than 0.5",
    });
  }
  if (rules.method !== "TRIMMED_MEAN" && rules.trimFraction !== 0) {
    issues.push({
      code: "TRIM_FRACTION_REQUIRES_TRIMMED_MEAN",
      message: "trimFraction only applies to the TRIMMED_MEAN method",
    });
  }
  if (rules.finalistCount !== null && rules.finalistCount < 1) {
    issues.push({
      code: "FINALIST_COUNT_OUT_OF_RANGE",
      message: "finalistCount must be null or at least 1",
    });
  }
  if (rules.tieBreakSequence.length === 0) {
    issues.push({
      code: "TIE_BREAK_SEQUENCE_EMPTY",
      message: "tieBreakSequence must contain at least one rule",
    });
  }
  if (new Set(rules.tieBreakSequence).size !== rules.tieBreakSequence.length) {
    issues.push({
      code: "TIE_BREAK_SEQUENCE_DUPLICATED",
      message: "tieBreakSequence must not repeat a rule",
    });
  }
  if (
    rules.tieBreakSequence.length > 0 &&
    rules.tieBreakSequence[rules.tieBreakSequence.length - 1] !== "SUBMISSION_ID_ASC"
  ) {
    issues.push({
      code: "TIE_BREAK_SEQUENCE_NOT_TOTAL",
      // Without a total final rule two submissions could tie with no defined order, making
      // the published ranking non-deterministic.
      message: "tieBreakSequence must end with SUBMISSION_ID_ASC to be deterministic",
    });
  }
  for (const rule of rules.tieBreakSequence) {
    if (!TIE_BREAK_RULES.includes(rule)) {
      issues.push({
        code: "TIE_BREAK_RULE_UNKNOWN",
        message: `Unknown tie-break rule: ${rule}`,
      });
    }
  }

  return issues;
}
