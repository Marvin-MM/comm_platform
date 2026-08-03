import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type {
  CriterionScore,
  LeaderboardEntry,
  Rubric,
  RubricCriterion,
  Score,
  Scorecard,
} from "../entities/Judging";
import type { JudgingPolicy } from "../entities/JudgingPolicy";

export interface RubricRepository {
  /** Returns the active rubric for a challenge round (first round when omitted). */
  findByChallenge(orgId: string, challengeId: string, tx?: Transaction): Promise<Rubric | null>;
  findById(orgId: string, rubricId: string, tx?: Transaction): Promise<Rubric | null>;
  findDraftByRound(orgId: string, challengeId: string, roundId: string, tx?: Transaction): Promise<Rubric | null>;
  nextVersionNumber(challengeId: string, roundId: string, tx?: Transaction): Promise<number>;
  save(rubric: Rubric, tx?: Transaction): Promise<void>;
  replaceCriteria(orgId: string, rubricId: string, criteria: ReadonlyArray<RubricCriterion>, tx?: Transaction): Promise<void>;
  listCriteria(rubricId: string, tx?: Transaction): Promise<ReadonlyArray<RubricCriterion>>;
  activateVersion(rubricId: string, at: Date, tx?: Transaction): Promise<boolean>;
}

export interface JudgingPolicyRepository {
  /** The ACTIVE policy for a round, or null when the round has none configured. */
  findActive(
    orgId: string,
    challengeId: string,
    roundId: string,
    tx?: Transaction,
  ): Promise<JudgingPolicy | null>;
  /**
   * Whether **any** active policy on the challenge blinds judging (§25.2).
   *
   * Challenge-wide rather than per round because the judge-facing submission list is itself
   * challenge-scoped. If one round is blind and the list were not, a judge assigned to that
   * round could read the identity from the list and carry it into their scoring — which is
   * exactly the influence the blind exists to prevent.
   */
  anyActiveBlindJudging(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<boolean>;
  findDraft(
    orgId: string,
    challengeId: string,
    roundId: string,
    tx?: Transaction,
  ): Promise<JudgingPolicy | null>;
  findById(
    orgId: string,
    policyId: string,
    tx?: Transaction,
  ): Promise<JudgingPolicy | null>;
  nextVersionNumber(
    challengeId: string,
    roundId: string,
    tx?: Transaction,
  ): Promise<number>;
  /** Creates or replaces the single DRAFT for a round. */
  saveDraft(policy: JudgingPolicy, tx?: Transaction): Promise<void>;
  /**
   * Retires the current ACTIVE version and promotes the draft, in one statement pair, so
   * the `one active per round` partial unique index is never transiently violated.
   * Returns false when the draft was not in DRAFT status.
   */
  activate(
    orgId: string,
    policyId: string,
    at: Date,
    tx?: Transaction,
  ): Promise<boolean>;
}

export interface ScoreRepository {
  /** Deterministic upsert on (submissionId, criterionId, judgeId) */
  upsert(score: Score, tx?: Transaction): Promise<void>;
  listBySubmission(submissionId: string, tx?: Transaction): Promise<ReadonlyArray<Score>>;
  listByChallenge(challengeId: string, tx?: Transaction): Promise<ReadonlyArray<Score>>;
}

export interface LeaderboardReadModel {
  replaceEntries(orgId: string, challengeId: string, entries: ReadonlyArray<LeaderboardEntry>, tx?: Transaction): Promise<void>;
  list(orgId: string, challengeId: string, tx?: Transaction): Promise<ReadonlyArray<LeaderboardEntry>>;
}

export interface JudgeAssignmentRecord {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly userId: string;
  readonly submissionId: string | null;
  readonly status: "ASSIGNED" | "ACCEPTED" | "DECLINED" | "RECUSED" | "COMPLETED" | "REVOKED";
  readonly conflictStatus: "NOT_DECLARED" | "NO_CONFLICT" | "CONFLICT_DECLARED";
  readonly conflictReason: string | null;
  readonly createdAt: Date;
}

export interface JudgeAssignmentRepository {
  assign(orgId: string, challengeId: string, userId: string, submissionId: string | null, id: string, assignedByUserId: string, tx?: Transaction): Promise<void>;
  isAssigned(challengeId: string, userId: string, submissionId?: string | null, tx?: Transaction): Promise<boolean>;
  findEligibleAssignment(challengeId: string, userId: string, submissionId: string, tx?: Transaction): Promise<JudgeAssignmentRecord | null>;
  declareConflict(challengeId: string, userId: string, submissionId: string | null, reason: string, at: Date, tx?: Transaction): Promise<string | null>;
  confirmNoConflict(
    challengeId: string,
    userId: string,
    submissionId: string | null,
    at: Date,
    tx?: Transaction,
  ): Promise<string | null>;
  markCompleted(assignmentId: string, at: Date, tx?: Transaction): Promise<void>;
  listForJudge(challengeId: string, userId: string, tx?: Transaction): Promise<ReadonlyArray<{ submissionId: string | null }>>;
  listByChallenge(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<JudgeAssignmentRecord>>;
}

export interface ScorecardRepository {
  findById(orgId: string, scorecardId: string, tx?: Transaction): Promise<Scorecard | null>;
  findByAssignmentAndSubmission(assignmentId: string, submissionId: string, rubricId: string, tx?: Transaction): Promise<Scorecard | null>;
  upsertDraft(input: {
    id: string;
    orgId: string;
    assignmentId: string;
    submissionId: string;
    rubricId: string;
    judgeUserId: string;
    at: Date;
  }, tx?: Transaction): Promise<Scorecard>;
  upsertCriterionScore(score: CriterionScore, tx?: Transaction): Promise<boolean>;
  listCriterionScores(scorecardId: string, tx?: Transaction): Promise<ReadonlyArray<CriterionScore>>;
  countSubmittedForRubric(rubricId: string, tx?: Transaction): Promise<number>;
  listSubmittedScoresByChallenge(
    challengeId: string,
    rubricId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<{
    submissionId: string;
    judgeUserId: string;
    criterionId: string;
    score: number;
  }>>;
  submit(scorecardId: string, overallComment: string | null, at: Date, tx?: Transaction): Promise<boolean>;
  reopen(scorecardId: string, expectedVersion: number, at: Date, tx?: Transaction): Promise<boolean>;
  listByChallenge(
    orgId: string,
    challengeId: string,
    submissionId?: string | null,
    tx?: Transaction,
  ): Promise<ReadonlyArray<Scorecard>>;
  listByJudge(
    orgId: string,
    challengeId: string,
    judgeUserId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<Scorecard>>;
}
