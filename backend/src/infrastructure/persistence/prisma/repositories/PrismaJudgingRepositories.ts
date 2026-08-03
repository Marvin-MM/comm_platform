import type {
  JudgeAssignmentRepository,
  LeaderboardReadModel,
  RubricRepository,
  ScorecardRepository,
  ScoreRepository,
} from "../../../../domain/judging/ports/JudgingPorts";
import {
  CriterionScore,
  LeaderboardEntry,
  Rubric,
  RubricCriterion,
  Score,
  Scorecard,
} from "../../../../domain/judging/entities/Judging";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

function mapScorecard(row: {
  id: string;
  orgId: string;
  assignmentId: string;
  submissionId: string;
  rubricId: string;
  judgeUserId: string;
  status: string;
  overallComment: string | null;
  submittedAt: Date | null;
  reopenedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}): Scorecard {
  return Scorecard.create({
    ...row,
    status: row.status as "DRAFT" | "SUBMITTED" | "REOPENED" | "RECUSED",
  });
}

function mapCriterionScore(row: {
  id: string;
  orgId: string;
  scorecardId: string;
  criterionId: string;
  score: number;
  comment: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}): CriterionScore {
  return CriterionScore.create(row);
}

export class PrismaRubricRepository implements RubricRepository {
  constructor(private readonly prisma: PrismaClient) {}
  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async findByChallenge(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<Rubric | null> {
    const row = await this.db(tx).rubric.findFirst({
      where: { orgId, challengeId, status: "ACTIVE" },
      orderBy: [{ round: { sequence: "asc" } }, { versionNumber: "desc" }],
    });
    return row ? this.mapRubric(row) : null;
  }

  async findById(
    orgId: string,
    rubricId: string,
    tx?: Transaction,
  ): Promise<Rubric | null> {
    const row = await this.db(tx).rubric.findFirst({
      where: { id: rubricId, orgId },
    });
    return row ? this.mapRubric(row) : null;
  }

  async findDraftByRound(
    orgId: string,
    challengeId: string,
    roundId: string,
    tx?: Transaction,
  ): Promise<Rubric | null> {
    const row = await this.db(tx).rubric.findFirst({
      where: { orgId, challengeId, roundId, status: "DRAFT" },
      orderBy: { versionNumber: "desc" },
    });
    return row ? this.mapRubric(row) : null;
  }

  async nextVersionNumber(
    challengeId: string,
    roundId: string,
    tx?: Transaction,
  ): Promise<number> {
    const aggregate = await this.db(tx).rubric.aggregate({
      where: { challengeId, roundId },
      _max: { versionNumber: true },
    });
    return (aggregate._max.versionNumber ?? 0) + 1;
  }

  private mapRubric(row: {
    id: string;
    orgId: string;
    challengeId: string;
    roundId: string;
    versionNumber: number;
    status: string;
    name: string;
    createdByUserId: string;
    activatedAt: Date | null;
    retiredAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }): Rubric {
    return Rubric.create({
      id: row.id,
      orgId: row.orgId,
      challengeId: row.challengeId,
      roundId: row.roundId,
      versionNumber: row.versionNumber,
      status: row.status as "DRAFT" | "ACTIVE" | "RETIRED",
      name: row.name,
      createdByUserId: row.createdByUserId,
      activatedAt: row.activatedAt,
      retiredAt: row.retiredAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  async save(rubric: Rubric, tx?: Transaction): Promise<void> {
    const p = rubric.toProps();
    await this.db(tx).rubric.upsert({
      where: { id: p.id },
      create: p,
      update: {
        name: p.name,
        updatedAt: p.updatedAt,
      },
    });
  }

  async replaceCriteria(
    orgId: string,
    rubricId: string,
    criteria: ReadonlyArray<RubricCriterion>,
    tx?: Transaction,
  ): Promise<void> {
    await this.db(tx).rubricCriterion.deleteMany({ where: { rubricId, orgId } });
    if (criteria.length === 0) return;
    await this.db(tx).rubricCriterion.createMany({
      data: criteria.map((c) => c.toProps()),
    });
  }

  async listCriteria(
    rubricId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<RubricCriterion>> {
    const rows = await this.db(tx).rubricCriterion.findMany({
      where: { rubricId },
      orderBy: { sortOrder: "asc" },
    });
    return rows.map((r) =>
      RubricCriterion.create({
        id: r.id,
        orgId: r.orgId,
        rubricId: r.rubricId,
        name: r.name,
        description: r.description,
        minimumScore: r.minimumScore,
        maxScore: r.maxScore,
        precision: r.precision,
        required: r.required,
        weight: r.weight,
        sortOrder: r.sortOrder,
        createdAt: r.createdAt,
      }),
    );
  }

  async activateVersion(
    rubricId: string,
    at: Date,
    tx?: Transaction,
  ): Promise<boolean> {
    const db = this.db(tx);
    const draft = await db.rubric.findUnique({ where: { id: rubricId } });
    if (!draft || draft.status !== "DRAFT") return false;

    await db.rubric.updateMany({
      where: {
        challengeId: draft.challengeId,
        roundId: draft.roundId,
        status: "ACTIVE",
      },
      data: { status: "RETIRED", retiredAt: at, updatedAt: at },
    });
    const updated = await db.rubric.updateMany({
      where: { id: rubricId, status: "DRAFT" },
      data: { status: "ACTIVE", activatedAt: at, updatedAt: at },
    });
    return updated.count === 1;
  }
}

export class PrismaScoreRepository implements ScoreRepository {
  constructor(private readonly prisma: PrismaClient) {}
  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async upsert(score: Score, tx?: Transaction): Promise<void> {
    const p = score.toProps();
    await this.db(tx).score.upsert({
      where: {
        submissionId_criterionId_judgeId: {
          submissionId: p.submissionId,
          criterionId: p.criterionId,
          judgeId: p.judgeId,
        },
      },
      create: p,
      update: {
        value: p.value,
        comment: p.comment,
        updatedAt: p.updatedAt,
      },
    });
  }

  async listBySubmission(
    submissionId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<Score>> {
    const rows = await this.db(tx).score.findMany({ where: { submissionId } });
    return rows.map((r) =>
      Score.create({
        id: r.id,
        orgId: r.orgId,
        submissionId: r.submissionId,
        criterionId: r.criterionId,
        judgeId: r.judgeId,
        value: r.value,
        comment: r.comment,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      }),
    );
  }

  async listByChallenge(
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<Score>> {
    const rows = await this.db(tx).score.findMany({
      where: { submission: { challengeId } },
    });
    return rows.map((r) =>
      Score.create({
        id: r.id,
        orgId: r.orgId,
        submissionId: r.submissionId,
        criterionId: r.criterionId,
        judgeId: r.judgeId,
        value: r.value,
        comment: r.comment,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      }),
    );
  }
}

export class PrismaLeaderboardReadModel implements LeaderboardReadModel {
  constructor(private readonly prisma: PrismaClient) {}
  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async replaceEntries(
    orgId: string,
    challengeId: string,
    entries: ReadonlyArray<LeaderboardEntry>,
    tx?: Transaction,
  ): Promise<void> {
    const db = this.db(tx);
    // Serialize concurrent recomputes for the same challenge (BullMQ concurrency > 1)
    await db.$executeRaw`
      SELECT pg_advisory_xact_lock(hashtext(${`lb:${challengeId}`}))
    `;
    await db.leaderboardEntry.deleteMany({ where: { orgId, challengeId } });
    if (entries.length === 0) return;
    await db.leaderboardEntry.createMany({
      data: entries.map((e) => e.toProps()),
    });
  }

  async list(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<LeaderboardEntry>> {
    const rows = await this.db(tx).leaderboardEntry.findMany({
      where: {
        orgId,
        challengeId,
      },
      orderBy: { rank: "asc" },
    });
    return rows.map((r) =>
      LeaderboardEntry.create({
        id: r.id,
        orgId: r.orgId,
        challengeId: r.challengeId,
        submissionId: r.submissionId,
        totalScore: r.totalScore,
        rank: r.rank,
        computedAt: r.computedAt,
      }),
    );
  }
}

export class PrismaJudgeAssignmentRepository implements JudgeAssignmentRepository {
  constructor(private readonly prisma: PrismaClient) {}
  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async assign(
    orgId: string,
    challengeId: string,
    userId: string,
    submissionId: string | null,
    id: string,
    assignedByUserId: string,
    tx?: Transaction,
  ): Promise<void> {
    // Prisma compound unique with nullable fields is awkward; do find-or-create.
    const existing = await this.db(tx).judgeAssignment.findFirst({
      where: { challengeId, userId, submissionId },
    });
    if (existing) {
      return;
    }
    await this.db(tx).judgeAssignment.create({
      data: {
        id,
        orgId,
        challengeId,
        userId,
        submissionId,
        assignedByUserId,
      },
    });
  }

  async isAssigned(
    challengeId: string,
    userId: string,
    submissionId?: string | null,
    tx?: Transaction,
  ): Promise<boolean> {
    const count = await this.db(tx).judgeAssignment.count({
      where: {
        challengeId,
        userId,
        status: { in: ["ASSIGNED", "ACCEPTED", "COMPLETED"] },
        conflictStatus: { not: "CONFLICT_DECLARED" },
        OR: [{ submissionId: null }, ...(submissionId ? [{ submissionId }] : [])],
      },
    });
    return count > 0;
  }

  async findEligibleAssignment(
    challengeId: string,
    userId: string,
    submissionId: string,
    tx?: Transaction,
  ) {
    const db = this.db(tx);
    const eligibleWhere = {
      challengeId,
      userId,
      status: { in: ["ASSIGNED", "ACCEPTED", "COMPLETED"] },
      conflictStatus: { not: "CONFLICT_DECLARED" },
    };
    const row =
      (await db.judgeAssignment.findFirst({
        where: { ...eligibleWhere, submissionId },
        orderBy: { createdAt: "asc" },
      })) ??
      (await db.judgeAssignment.findFirst({
        where: { ...eligibleWhere, submissionId: null },
        orderBy: { createdAt: "asc" },
      }));
    return row
      ? {
          id: row.id,
          orgId: row.orgId,
          challengeId: row.challengeId,
          userId: row.userId,
          submissionId: row.submissionId,
          status: row.status as "ASSIGNED" | "ACCEPTED" | "DECLINED" | "RECUSED" | "COMPLETED" | "REVOKED",
          conflictStatus: row.conflictStatus as "NOT_DECLARED" | "NO_CONFLICT" | "CONFLICT_DECLARED",
          conflictReason: row.conflictReason,
          createdAt: row.createdAt,
        }
      : null;
  }

  async declareConflict(
    challengeId: string,
    userId: string,
    submissionId: string | null,
    reason: string,
    at: Date,
    tx?: Transaction,
  ): Promise<string | null> {
    const db = this.db(tx);
    const conflictWhere = {
      challengeId,
      userId,
      status: { notIn: ["REVOKED", "COMPLETED"] },
    };
    const row =
      (submissionId
        ? await db.judgeAssignment.findFirst({
            where: { ...conflictWhere, submissionId },
            orderBy: { createdAt: "asc" },
          })
        : null) ??
      (await db.judgeAssignment.findFirst({
        where: { ...conflictWhere, submissionId: null },
        orderBy: { createdAt: "asc" },
      }));
    if (!row) return null;
    await db.judgeAssignment.update({
      where: { id: row.id },
      data: {
        status: "RECUSED",
        conflictStatus: "CONFLICT_DECLARED",
        conflictReason: reason,
        updatedAt: at,
      },
    });
    await db.scorecard.updateMany({
      where: { assignmentId: row.id, ...(submissionId ? { submissionId } : {}) },
      data: { status: "RECUSED", updatedAt: at, version: { increment: 1 } },
    });
    return row.id;
  }

  async confirmNoConflict(
    challengeId: string,
    userId: string,
    submissionId: string | null,
    at: Date,
    tx?: Transaction,
  ): Promise<string | null> {
    const db = this.db(tx);
    const eligibleWhere = {
      challengeId,
      userId,
      status: { in: ["ASSIGNED", "ACCEPTED"] },
      conflictStatus: { in: ["NOT_DECLARED", "NO_CONFLICT"] },
    };
    const row =
      (submissionId
        ? await db.judgeAssignment.findFirst({
            where: { ...eligibleWhere, submissionId },
            orderBy: { createdAt: "asc" },
          })
        : null) ??
      (await db.judgeAssignment.findFirst({
        where: { ...eligibleWhere, submissionId: null },
        orderBy: { createdAt: "asc" },
      }));
    if (!row) return null;
    await db.judgeAssignment.update({
      where: { id: row.id },
      data: {
        status: "ACCEPTED",
        conflictStatus: "NO_CONFLICT",
        conflictReason: null,
        updatedAt: at,
      },
    });
    return row.id;
  }

  async markCompleted(
    assignmentId: string,
    at: Date,
    tx?: Transaction,
  ): Promise<void> {
    await this.db(tx).judgeAssignment.updateMany({
      where: {
        id: assignmentId,
        status: { in: ["ASSIGNED", "ACCEPTED"] },
      },
      data: { status: "COMPLETED", updatedAt: at },
    });
  }

  async listForJudge(
    challengeId: string,
    userId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<{ submissionId: string | null }>> {
    const rows = await this.db(tx).judgeAssignment.findMany({
      where: {
        challengeId,
        userId,
        status: { notIn: ["DECLINED", "RECUSED", "REVOKED"] },
        conflictStatus: { not: "CONFLICT_DECLARED" },
      },
    });
    return rows.map((r) => ({ submissionId: r.submissionId }));
  }

  async listByChallenge(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<
    ReadonlyArray<{
      id: string;
      orgId: string;
      challengeId: string;
      userId: string;
      submissionId: string | null;
      status: "ASSIGNED" | "ACCEPTED" | "DECLINED" | "RECUSED" | "COMPLETED" | "REVOKED";
      conflictStatus: "NOT_DECLARED" | "NO_CONFLICT" | "CONFLICT_DECLARED";
      conflictReason: string | null;
      createdAt: Date;
    }>
  > {
    const rows = await this.db(tx).judgeAssignment.findMany({
      where: { orgId, challengeId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((r) => ({
      id: r.id,
      orgId: r.orgId,
      challengeId: r.challengeId,
      userId: r.userId,
      submissionId: r.submissionId,
      status: r.status as "ASSIGNED" | "ACCEPTED" | "DECLINED" | "RECUSED" | "COMPLETED" | "REVOKED",
      conflictStatus: r.conflictStatus as "NOT_DECLARED" | "NO_CONFLICT" | "CONFLICT_DECLARED",
      conflictReason: r.conflictReason,
      createdAt: r.createdAt,
    }));
  }
}

export class PrismaScorecardRepository implements ScorecardRepository {
  constructor(private readonly prisma: PrismaClient) {}
  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async findByAssignmentAndSubmission(
    assignmentId: string,
    submissionId: string,
    rubricId: string,
    tx?: Transaction,
  ): Promise<Scorecard | null> {
    const row = await this.db(tx).scorecard.findUnique({
      where: {
        assignmentId_submissionId_rubricId: {
          assignmentId,
          submissionId,
          rubricId,
        },
      },
    });
    return row ? mapScorecard(row) : null;
  }

  async findById(
    orgId: string,
    scorecardId: string,
    tx?: Transaction,
  ): Promise<Scorecard | null> {
    const row = await this.db(tx).scorecard.findFirst({
      where: { id: scorecardId, orgId },
    });
    return row ? mapScorecard(row) : null;
  }

  async upsertDraft(
    input: {
      id: string;
      orgId: string;
      assignmentId: string;
      submissionId: string;
      rubricId: string;
      judgeUserId: string;
      at: Date;
    },
    tx?: Transaction,
  ): Promise<Scorecard> {
    const db = this.db(tx);
    await db.$executeRaw`
      SELECT pg_advisory_xact_lock(hashtext(${`scorecard:${input.assignmentId}:${input.submissionId}:${input.rubricId}`}))
    `;
    const existing = await db.scorecard.findUnique({
      where: {
        assignmentId_submissionId_rubricId: {
          assignmentId: input.assignmentId,
          submissionId: input.submissionId,
          rubricId: input.rubricId,
        },
      },
    });
    if (existing) return mapScorecard(existing);

    const row = await db.scorecard.create({
      data: {
        id: input.id,
        orgId: input.orgId,
        assignmentId: input.assignmentId,
        submissionId: input.submissionId,
        rubricId: input.rubricId,
        judgeUserId: input.judgeUserId,
        status: "DRAFT",
        version: 1,
        createdAt: input.at,
        updatedAt: input.at,
      },
    });
    return mapScorecard(row);
  }

  async upsertCriterionScore(score: CriterionScore, tx?: Transaction): Promise<boolean> {
    const p = score.toProps();
    const scorecard = await this.db(tx).scorecard.findUnique({
      where: { id: p.scorecardId },
      select: { status: true },
    });
    if (scorecard?.status === "SUBMITTED") {
      return false;
    }
    await this.db(tx).criterionScore.upsert({
      where: {
        scorecardId_criterionId: {
          scorecardId: p.scorecardId,
          criterionId: p.criterionId,
        },
      },
      create: p,
      update: {
        score: p.score,
        comment: p.comment,
        updatedAt: p.updatedAt,
        version: { increment: 1 },
      },
    });
    return true;
  }

  async listCriterionScores(
    scorecardId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<CriterionScore>> {
    const rows = await this.db(tx).criterionScore.findMany({
      where: { scorecardId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map(mapCriterionScore);
  }

  async countSubmittedForRubric(
    rubricId: string,
    tx?: Transaction,
  ): Promise<number> {
    return this.db(tx).scorecard.count({
      where: { rubricId, status: "SUBMITTED" },
    });
  }

  async listSubmittedScoresByChallenge(
    challengeId: string,
    rubricId: string,
    tx?: Transaction,
  ): Promise<
    ReadonlyArray<{
      submissionId: string;
      judgeUserId: string;
      criterionId: string;
      score: number;
    }>
  > {
    const rows = await this.db(tx).criterionScore.findMany({
      where: {
        scorecard: {
          rubricId,
          status: "SUBMITTED",
          submission: { challengeId },
        },
      },
      select: {
        criterionId: true,
        score: true,
        scorecard: {
          select: { submissionId: true, judgeUserId: true },
        },
      },
    });
    return rows.map((row) => ({
      submissionId: row.scorecard.submissionId,
      judgeUserId: row.scorecard.judgeUserId,
      criterionId: row.criterionId,
      score: row.score,
    }));
  }

  async submit(
    scorecardId: string,
    overallComment: string | null,
    at: Date,
    tx?: Transaction,
  ): Promise<boolean> {
    const updated = await this.db(tx).scorecard.updateMany({
      where: { id: scorecardId, status: { in: ["DRAFT", "REOPENED"] } },
      data: {
        status: "SUBMITTED",
        overallComment,
        submittedAt: at,
        updatedAt: at,
        version: { increment: 1 },
      },
    });
    return updated.count === 1;
  }

  async reopen(
    scorecardId: string,
    expectedVersion: number,
    at: Date,
    tx?: Transaction,
  ): Promise<boolean> {
    const updated = await this.db(tx).scorecard.updateMany({
      where: {
        id: scorecardId,
        status: "SUBMITTED",
        version: expectedVersion,
      },
      data: {
        status: "REOPENED",
        reopenedAt: at,
        updatedAt: at,
        version: { increment: 1 },
      },
    });
    return updated.count === 1;
  }

  async listByChallenge(
    orgId: string,
    challengeId: string,
    submissionId?: string | null,
    tx?: Transaction,
  ): Promise<ReadonlyArray<Scorecard>> {
    const rows = await this.db(tx).scorecard.findMany({
      where: {
        orgId,
        submission: { challengeId },
        ...(submissionId ? { submissionId } : {}),
      },
      orderBy: [{ submissionId: "asc" }, { createdAt: "asc" }],
    });
    return rows.map(mapScorecard);
  }

  async listByJudge(
    orgId: string,
    challengeId: string,
    judgeUserId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<Scorecard>> {
    const rows = await this.db(tx).scorecard.findMany({
      where: { orgId, judgeUserId, submission: { challengeId } },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map(mapScorecard);
  }
}
