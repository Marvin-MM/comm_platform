export interface RubricProps {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly roundId: string;
  readonly versionNumber: number;
  readonly status: "DRAFT" | "ACTIVE" | "RETIRED";
  readonly name: string;
  readonly createdByUserId: string;
  readonly activatedAt: Date | null;
  readonly retiredAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class Rubric {
  private constructor(private props: RubricProps) {}
  static create(props: RubricProps): Rubric { return new Rubric(props); }
  get id() { return this.props.id; }
  get orgId() { return this.props.orgId; }
  get challengeId() { return this.props.challengeId; }
  get roundId() { return this.props.roundId; }
  get versionNumber() { return this.props.versionNumber; }
  get status() { return this.props.status; }
  get name() { return this.props.name; }
  get createdByUserId() { return this.props.createdByUserId; }
  get activatedAt() { return this.props.activatedAt; }
  get retiredAt() { return this.props.retiredAt; }
  toProps() { return this.props; }
}

export interface RubricCriterionProps {
  readonly id: string;
  readonly orgId: string;
  readonly rubricId: string;
  readonly name: string;
  readonly description: string | null;
  readonly minimumScore: number;
  readonly maxScore: number;
  readonly precision: number;
  readonly required: boolean;
  readonly weight: number;
  readonly sortOrder: number;
  readonly createdAt: Date;
}

export class RubricCriterion {
  private constructor(private props: RubricCriterionProps) {}
  static create(props: RubricCriterionProps): RubricCriterion { return new RubricCriterion(props); }
  get id() { return this.props.id; }
  get orgId() { return this.props.orgId; }
  get rubricId() { return this.props.rubricId; }
  get name() { return this.props.name; }
  get minimumScore() { return this.props.minimumScore; }
  get maxScore() { return this.props.maxScore; }
  get precision() { return this.props.precision; }
  get required() { return this.props.required; }
  get weight() { return this.props.weight; }
  get sortOrder() { return this.props.sortOrder; }
  toProps() { return this.props; }
}

export interface ScoreProps {
  readonly id: string;
  readonly orgId: string;
  readonly submissionId: string;
  readonly criterionId: string;
  readonly judgeId: string;
  readonly value: number;
  readonly comment: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class Score {
  private constructor(private props: ScoreProps) {}
  static create(props: ScoreProps): Score { return new Score(props); }
  get id() { return this.props.id; }
  get orgId() { return this.props.orgId; }
  get submissionId() { return this.props.submissionId; }
  get criterionId() { return this.props.criterionId; }
  get judgeId() { return this.props.judgeId; }
  get value() { return this.props.value; }
  get comment() { return this.props.comment; }
  toProps() { return this.props; }
}

export type ScorecardStatus = "DRAFT" | "SUBMITTED" | "REOPENED" | "RECUSED";

export interface ScorecardProps {
  readonly id: string;
  readonly orgId: string;
  readonly assignmentId: string;
  readonly submissionId: string;
  readonly rubricId: string;
  readonly judgeUserId: string;
  readonly status: ScorecardStatus;
  readonly overallComment: string | null;
  readonly submittedAt: Date | null;
  readonly reopenedAt: Date | null;
  readonly version: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class Scorecard {
  private constructor(private props: ScorecardProps) {}
  static create(props: ScorecardProps): Scorecard { return new Scorecard(props); }
  get id() { return this.props.id; }
  get orgId() { return this.props.orgId; }
  get assignmentId() { return this.props.assignmentId; }
  get submissionId() { return this.props.submissionId; }
  get rubricId() { return this.props.rubricId; }
  get judgeUserId() { return this.props.judgeUserId; }
  get status() { return this.props.status; }
  get overallComment() { return this.props.overallComment; }
  get submittedAt() { return this.props.submittedAt; }
  get reopenedAt() { return this.props.reopenedAt; }
  get version() { return this.props.version; }
  get createdAt() { return this.props.createdAt; }
  get updatedAt() { return this.props.updatedAt; }
  get finalized() { return this.props.status === "SUBMITTED"; }
  toProps() { return this.props; }
}

export interface CriterionScoreProps {
  readonly id: string;
  readonly orgId: string;
  readonly scorecardId: string;
  readonly criterionId: string;
  readonly score: number;
  readonly comment: string | null;
  readonly version: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class CriterionScore {
  private constructor(private props: CriterionScoreProps) {}
  static create(props: CriterionScoreProps): CriterionScore { return new CriterionScore(props); }
  get id() { return this.props.id; }
  get orgId() { return this.props.orgId; }
  get scorecardId() { return this.props.scorecardId; }
  get criterionId() { return this.props.criterionId; }
  get score() { return this.props.score; }
  get comment() { return this.props.comment; }
  get version() { return this.props.version; }
  get createdAt() { return this.props.createdAt; }
  get updatedAt() { return this.props.updatedAt; }
  toProps() { return this.props; }
}

export interface LeaderboardEntryProps {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly submissionId: string;
  readonly totalScore: number;
  readonly rank: number;
  readonly computedAt: Date;
}

export class LeaderboardEntry {
  private constructor(private props: LeaderboardEntryProps) {}
  static create(props: LeaderboardEntryProps): LeaderboardEntry { return new LeaderboardEntry(props); }
  get id() { return this.props.id; }
  get orgId() { return this.props.orgId; }
  get challengeId() { return this.props.challengeId; }
  get submissionId() { return this.props.submissionId; }
  get totalScore() { return this.props.totalScore; }
  get rank() { return this.props.rank; }
  get computedAt() { return this.props.computedAt; }
  toProps() { return this.props; }
}
