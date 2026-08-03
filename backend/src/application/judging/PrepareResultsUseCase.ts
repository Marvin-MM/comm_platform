import type { Rubric, RubricCriterion, Scorecard } from "../../domain/judging/entities/Judging";
import type {
  JudgeAssignmentRecord,
  JudgeAssignmentRepository,
  JudgingPolicyRepository,
  RubricRepository,
  ScorecardRepository,
} from "../../domain/judging/ports/JudgingPorts";
import {
  DEFAULT_JUDGING_POLICY,
  type JudgingPolicyRules,
} from "../../domain/judging/entities/JudgingPolicy";
import {
  normalizePerJudge,
  rankSubmissions,
  scoreCard,
  type CardScore,
} from "../../domain/judging/services/ScoreAggregation";
import type { SubmissionRepository } from "../../domain/submission/ports/SubmissionRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  type DomainError,
} from "../../domain/shared-kernel/errors/DomainError";
import type { Transaction, UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export interface PreparedResultEntry {
  readonly submissionId: string;
  readonly rank: number;
  readonly aggregateScore: number;
  readonly judgeCount: number;
  readonly disqualified: boolean;
  readonly finalist: boolean;
  readonly tieBreakData: Readonly<Record<string, unknown>>;
}

export interface ResultPreparation {
  readonly ready: boolean;
  readonly issues: ReadonlyArray<{
    readonly code: string;
    readonly message: string;
    readonly assignmentId?: string;
    readonly submissionId?: string;
  }>;
  readonly policy: Readonly<Record<string, unknown>>;
  readonly rubricSnapshot: Readonly<Record<string, unknown>>;
  readonly rubricId: string;
  readonly roundId: string;
  readonly entries: ReadonlyArray<PreparedResultEntry>;
}

export class PrepareResultsUseCase {
  constructor(
    private readonly rubrics: RubricRepository,
    private readonly scorecards: ScorecardRepository,
    private readonly assignments: JudgeAssignmentRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
    private readonly policies: JudgingPolicyRepository,
    private readonly submissions: SubmissionRepository,
  ) {}

  async execute(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly challengeId: string;
  }): Promise<Result<ResultPreparation, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const membership = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (
          !capabilityPolicy.allows("results:publish", {
            orgMembership: membership,
          })
        ) {
          return err(new ForbiddenError("Result preparation access denied"));
        }
        const preparation = await loadResultPreparation(
          this.rubrics,
          this.scorecards,
          this.assignments,
          input.orgId,
          input.challengeId,
          tx,
          this.policies,
          this.submissions,
        );
        return preparation
          ? ok(preparation)
          : err(new NotFoundError("Active rubric not found"));
      },
    );
  }
}

export async function loadResultPreparation(
  rubrics: RubricRepository,
  scorecards: ScorecardRepository,
  assignments: JudgeAssignmentRepository,
  orgId: string,
  challengeId: string,
  tx: Transaction,
  policies?: JudgingPolicyRepository,
  submissions?: SubmissionRepository,
): Promise<ResultPreparation | null> {
  const rubric = await rubrics.findByChallenge(orgId, challengeId, tx);
  if (!rubric) return null;
  const [criteria, cards, assignmentRows] = await Promise.all([
    rubrics.listCriteria(rubric.id, tx),
    scorecards.listByChallenge(orgId, challengeId, null, tx),
    assignments.listByChallenge(orgId, challengeId, tx),
  ]);
  const cardScores = await Promise.all(
    cards.map(async (card) => ({
      card,
      scores: await scorecards.listCriterionScores(card.id, tx),
    })),
  );

  // Absence of a configured policy means the documented default, which reproduces the
  // pre-Gate-4 behaviour exactly — so introducing configurability changes no past result.
  const activePolicy = policies
    ? await policies.findActive(orgId, challengeId, rubric.roundId, tx)
    : null;
  const rules = activePolicy?.rules ?? DEFAULT_JUDGING_POLICY;

  // Disqualification is a submission-level fact; it was previously hard-coded to false.
  const disqualifiedIds = new Set<string>();
  if (submissions) {
    let cursor: string | null = null;
    do {
      const page: {
        items: ReadonlyArray<{ id: string; status: string }>;
        nextCursor: string | null;
      } = await submissions.listByChallenge(orgId, challengeId, cursor, 200, tx);
      for (const submission of page.items) {
        if (submission.status === "DISQUALIFIED") {
          disqualifiedIds.add(submission.id);
        }
      }
      cursor = page.nextCursor;
    } while (cursor !== null);
  }

  return prepareResults(rubric, criteria, cardScores, assignmentRows, {
    rules,
    policyVersion: activePolicy
      ? {
          id: activePolicy.id,
          versionNumber: activePolicy.versionNumber,
          activatedAt: activePolicy.activatedAt?.toISOString() ?? null,
        }
      : null,
    disqualifiedSubmissionIds: disqualifiedIds,
  });
}

export interface PrepareResultsOptions {
  readonly rules: JudgingPolicyRules;
  readonly policyVersion: {
    readonly id: string;
    readonly versionNumber: number;
    readonly activatedAt: string | null;
  } | null;
  readonly disqualifiedSubmissionIds: ReadonlySet<string>;
}

export function prepareResults(
  rubric: Rubric,
  criteria: ReadonlyArray<RubricCriterion>,
  cards: ReadonlyArray<{
    card: Scorecard;
    scores: ReadonlyArray<{ criterionId: string; score: number }>;
  }>,
  assignments: ReadonlyArray<JudgeAssignmentRecord>,
  options?: Partial<PrepareResultsOptions>,
): ResultPreparation {
  const rules = options?.rules ?? DEFAULT_JUDGING_POLICY;
  const disqualifiedIds = options?.disqualifiedSubmissionIds ?? new Set<string>();

  const issues: Array<{
    code: string;
    message: string;
    assignmentId?: string;
    submissionId?: string;
  }> = [];
  if (criteria.length === 0) {
    issues.push({ code: "RUBRIC_EMPTY", message: "The active rubric has no criteria" });
  }

  const submitted = cards.filter(({ card }) => card.status === "SUBMITTED");
  const completedKeys = new Set(
    submitted.map(({ card }) => `${card.assignmentId}:${card.submissionId}`),
  );
  for (const assignment of assignments) {
    if (
      assignment.submissionId &&
      !["DECLINED", "RECUSED", "REVOKED"].includes(assignment.status) &&
      !completedKeys.has(`${assignment.id}:${assignment.submissionId}`)
    ) {
      issues.push({
        code: "ASSIGNMENT_INCOMPLETE",
        message: "An assigned scorecard has not been finalized",
        assignmentId: assignment.id,
        submissionId: assignment.submissionId,
      });
    }
  }

  const weightings = criteria.map((criterion) => ({
    id: criterion.id,
    minimumScore: criterion.minimumScore,
    maxScore: criterion.maxScore,
    weight: criterion.weight,
    required: criterion.required,
  }));

  let cardScores: CardScore[] = [];
  for (const { card, scores } of submitted) {
    const byCriterion = new Map(scores.map((s) => [s.criterionId, s.score]));
    const scored = scoreCard(weightings, byCriterion, rules);
    if (scored === null) {
      // A required criterion is missing and the policy treats that as blocking.
      issues.push({
        code: "SCORECARD_INCOMPLETE",
        message: "A finalized scorecard is missing a required criterion score",
        submissionId: card.submissionId,
      });
      continue;
    }
    cardScores.push({
      submissionId: card.submissionId,
      judgeUserId: card.judgeUserId,
      value: scored.value,
    });
  }

  if (rules.judgeNormalization === "Z_SCORE") {
    cardScores = [...normalizePerJudge(cardScores)];
  }

  const bySubmission = new Map<string, number[]>();
  for (const card of cardScores) {
    const values = bySubmission.get(card.submissionId) ?? [];
    values.push(card.value);
    bySubmission.set(card.submissionId, values);
  }
  if (bySubmission.size === 0) {
    issues.push({
      code: "NO_FINALIZED_SCORECARDS",
      message: "No finalized scorecards are available",
    });
  }

  // The configured judge minimum blocks publication rather than silently ranking a
  // submission that too few judges reviewed.
  for (const [submissionId, values] of bySubmission) {
    if (
      !disqualifiedIds.has(submissionId) &&
      values.length < rules.minimumCompletedJudges
    ) {
      issues.push({
        code: "INSUFFICIENT_JUDGES",
        message: `Submission scored by ${values.length} judge(s); policy requires ${rules.minimumCompletedJudges}`,
        submissionId,
      });
    }
  }

  const entries = rankSubmissions(
    [...bySubmission.entries()].map(([submissionId, values]) => ({
      submissionId,
      values,
      disqualified: disqualifiedIds.has(submissionId),
    })),
    rules,
  );

  return {
    ready: issues.length === 0,
    issues,
    policy: {
      schemaVersion: 2,
      source: options?.policyVersion ? "CONFIGURED" : "DEFAULT",
      policyId: options?.policyVersion?.id ?? null,
      policyVersionNumber: options?.policyVersion?.versionNumber ?? null,
      policyActivatedAt: options?.policyVersion?.activatedAt ?? null,
      method: rules.method,
      trimFraction: rules.trimFraction,
      minimumCompletedJudges: rules.minimumCompletedJudges,
      missingScoreTreatment: rules.missingScoreTreatment,
      judgeNormalization: rules.judgeNormalization,
      tieBreakSequence: [...rules.tieBreakSequence],
      decimalPlaces: rules.decimalPlaces,
      disqualificationHandling: rules.disqualificationHandling,
      finalistCount: rules.finalistCount,
    },
    rubricSnapshot: {
      id: rubric.id,
      roundId: rubric.roundId,
      versionNumber: rubric.versionNumber,
      name: rubric.name,
      criteria: criteria.map((criterion) => ({
        id: criterion.id,
        name: criterion.name,
        minimumScore: criterion.minimumScore,
        maximumScore: criterion.maxScore,
        precision: criterion.precision,
        required: criterion.required,
        weight: criterion.weight,
        sequence: criterion.sortOrder,
      })),
    },
    rubricId: rubric.id,
    roundId: rubric.roundId,
    entries,
  };
}
