import type { ResultSnapshotRepository } from "../../../../domain/results/ports/ResultSnapshotRepository";
import {
  ResultSnapshot,
  type ResultSnapshotStatus,
} from "../../../../domain/results/entities/ResultSnapshot";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";
import type { Prisma } from "../generated/client";

type SnapshotRow = {
  id: string;
  orgId: string;
  challengeId: string;
  roundId: string | null;
  versionNumber: number;
  status: string;
  aggregationPolicySnapshot: unknown;
  rubricSnapshot: unknown;
  generatedAt: Date;
  publishedAt: Date | null;
  publishedByUserId: string | null;
  reason: string | null;
  createdAt: Date;
  entries?: Array<{
    id: string;
    resultSnapshotId: string;
    submissionId: string;
    rank: number;
    aggregateScore: number;
    tieBreakData: unknown;
    judgeCount: number;
    disqualified: boolean;
  }>;
};

function mapSnapshot(row: SnapshotRow): ResultSnapshot {
  return ResultSnapshot.create({
    id: row.id,
    orgId: row.orgId,
    challengeId: row.challengeId,
    roundId: row.roundId,
    versionNumber: row.versionNumber,
    status: row.status as ResultSnapshotStatus,
    aggregationPolicySnapshot: (row.aggregationPolicySnapshot ?? {}) as Record<
      string,
      unknown
    >,
    rubricSnapshot: (row.rubricSnapshot ?? {}) as Record<string, unknown>,
    generatedAt: row.generatedAt,
    publishedAt: row.publishedAt,
    publishedByUserId: row.publishedByUserId,
    reason: row.reason,
    createdAt: row.createdAt,
    entries: (row.entries ?? []).map((e) => ({
      id: e.id,
      resultSnapshotId: e.resultSnapshotId,
      submissionId: e.submissionId,
      rank: e.rank,
      aggregateScore: e.aggregateScore,
      tieBreakData: (e.tieBreakData ?? {}) as Record<string, unknown>,
      judgeCount: e.judgeCount,
      disqualified: e.disqualified,
    })),
  });
}

export class PrismaResultSnapshotRepository implements ResultSnapshotRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async nextVersionNumber(challengeId: string, tx?: Transaction): Promise<number> {
    const agg = await this.db(tx).resultSnapshot.aggregate({
      where: { challengeId },
      _max: { versionNumber: true },
    });
    return (agg._max.versionNumber ?? 0) + 1;
  }

  async save(snapshot: ResultSnapshot, tx?: Transaction): Promise<void> {
    const p = snapshot.toProps();
    const db = this.db(tx);
    await db.resultSnapshot.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        orgId: p.orgId,
        challengeId: p.challengeId,
        roundId: p.roundId,
        versionNumber: p.versionNumber,
        status: p.status,
        aggregationPolicySnapshot: p.aggregationPolicySnapshot as Prisma.InputJsonValue,
        rubricSnapshot: p.rubricSnapshot as Prisma.InputJsonValue,
        generatedAt: p.generatedAt,
        publishedAt: p.publishedAt,
        publishedByUserId: p.publishedByUserId,
        reason: p.reason,
        createdAt: p.createdAt,
        entries: {
          create: p.entries.map((e) => ({
            id: e.id,
            submissionId: e.submissionId,
            rank: e.rank,
            aggregateScore: e.aggregateScore,
            tieBreakData: e.tieBreakData as Prisma.InputJsonValue,
            judgeCount: e.judgeCount,
            disqualified: e.disqualified,
          })),
        },
      },
      update: {
        status: p.status,
        publishedAt: p.publishedAt,
        publishedByUserId: p.publishedByUserId,
        reason: p.reason,
      },
    });
  }

  async supersedePublished(challengeId: string, tx?: Transaction): Promise<void> {
    await this.db(tx).resultSnapshot.updateMany({
      where: { challengeId, status: "PUBLISHED" },
      data: { status: "SUPERSEDED" },
    });
  }

  async findPublished(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ResultSnapshot | null> {
    const row = await this.db(tx).resultSnapshot.findFirst({
      where: { orgId, challengeId, status: "PUBLISHED" },
      include: { entries: { orderBy: { rank: "asc" } } },
      orderBy: { versionNumber: "desc" },
    });
    return row ? mapSnapshot(row) : null;
  }

  async findById(
    orgId: string,
    id: string,
    tx?: Transaction,
  ): Promise<ResultSnapshot | null> {
    const row = await this.db(tx).resultSnapshot.findFirst({
      where: { id, orgId },
      include: { entries: { orderBy: { rank: "asc" } } },
    });
    return row ? mapSnapshot(row) : null;
  }

  async listVersions(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ResultSnapshot>> {
    const rows = await this.db(tx).resultSnapshot.findMany({
      where: { orgId, challengeId },
      include: { entries: { orderBy: { rank: "asc" } } },
      orderBy: { versionNumber: "desc" },
    });
    return rows.map(mapSnapshot);
  }
}
