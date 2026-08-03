import type { SubmissionRepository } from "../../../../domain/submission/ports/SubmissionRepository";
import {
  Submission,
  SubmissionAsset,
  SubmissionRevision,
  type AssetStatus,
  type SubmissionStatus,
} from "../../../../domain/submission/entities/Submission";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";
import type { Prisma } from "../generated/client";

function mapSubmission(row: {
  id: string;
  orgId: string;
  challengeId: string;
  teamId: string;
  trackId: string | null;
  roundId: string | null;
  title: string;
  summary: string | null;
  techStack: string[];
  repoUrl: string | null;
  deckUrl: string | null;
  demoVideoUrl: string | null;
  status: string;
  version: number;
  currentRevisionNumber: number;
  locked: boolean;
  submittedAt: Date | null;
  lockedAt: Date | null;
  reopenedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): Submission {
  return Submission.create({
    id: row.id,
    orgId: row.orgId,
    challengeId: row.challengeId,
    teamId: row.teamId,
    trackId: row.trackId,
    roundId: row.roundId,
    title: row.title,
    summary: row.summary,
    techStack: row.techStack,
    repoUrl: row.repoUrl,
    deckUrl: row.deckUrl,
    demoVideoUrl: row.demoVideoUrl,
    status: row.status as SubmissionStatus,
    version: row.version,
    currentRevisionNumber: row.currentRevisionNumber,
    locked: row.locked,
    submittedAt: row.submittedAt,
    lockedAt: row.lockedAt,
    reopenedAt: row.reopenedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

function mapAsset(row: {
  id: string;
  orgId: string;
  submissionId: string;
  status: string;
  sortOrder: number;
  publicId: string | null;
  secureUrl: string | null;
  width: number | null;
  height: number | null;
  bytes: number | null;
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}): SubmissionAsset {
  return SubmissionAsset.create({
    ...row,
    status: row.status as AssetStatus,
  });
}

export class PrismaSubmissionRepository implements SubmissionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async findById(orgId: string, id: string, tx?: Transaction): Promise<Submission | null> {
    const row = await this.db(tx).submission.findFirst({ where: { id, orgId } });
    return row ? mapSubmission(row) : null;
  }

  async findByTeam(
    challengeId: string,
    teamId: string,
    tx?: Transaction,
  ): Promise<Submission | null> {
    const row = await this.db(tx).submission.findUnique({
      where: { challengeId_teamId: { challengeId, teamId } },
    });
    return row ? mapSubmission(row) : null;
  }

  async save(submission: Submission, tx?: Transaction): Promise<void> {
    const p = submission.toProps();
    await this.db(tx).submission.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        orgId: p.orgId,
        challengeId: p.challengeId,
        teamId: p.teamId,
        trackId: p.trackId,
        roundId: p.roundId,
        title: p.title,
        summary: p.summary,
        techStack: [...p.techStack],
        repoUrl: p.repoUrl,
        deckUrl: p.deckUrl,
        demoVideoUrl: p.demoVideoUrl,
        status: p.status,
        version: p.version,
        currentRevisionNumber: p.currentRevisionNumber,
        locked: p.locked,
        submittedAt: p.submittedAt,
        lockedAt: p.lockedAt,
        reopenedAt: p.reopenedAt,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      },
      update: {
        title: p.title,
        summary: p.summary,
        techStack: [...p.techStack],
        repoUrl: p.repoUrl,
        deckUrl: p.deckUrl,
        demoVideoUrl: p.demoVideoUrl,
        trackId: p.trackId,
        roundId: p.roundId,
        status: p.status,
        version: p.version,
        currentRevisionNumber: p.currentRevisionNumber,
        locked: p.locked,
        submittedAt: p.submittedAt,
        lockedAt: p.lockedAt,
        reopenedAt: p.reopenedAt,
        updatedAt: p.updatedAt,
      },
    });
  }

  async saveRevision(revision: SubmissionRevision, tx?: Transaction): Promise<void> {
    const p = revision.toProps();
    await this.db(tx).submissionRevision.create({
      data: {
        id: p.id,
        orgId: p.orgId,
        submissionId: p.submissionId,
        revisionNumber: p.revisionNumber,
        snapshot: p.snapshot as Prisma.InputJsonValue,
        rosterSnapshot: p.rosterSnapshot as unknown as Prisma.InputJsonValue,
        submittedByUserId: p.submittedByUserId,
        submissionType: p.submissionType,
        reason: p.reason,
        createdAt: p.createdAt,
      },
    });
  }

  async findRevision(
    orgId: string,
    submissionId: string,
    revisionNumber?: number | null,
    tx?: Transaction,
  ): Promise<SubmissionRevision | null> {
    const row = await this.db(tx).submissionRevision.findFirst({
      where: {
        orgId,
        submissionId,
        ...(revisionNumber ? { revisionNumber } : {}),
      },
      orderBy: { revisionNumber: "desc" },
    });
    return row
      ? SubmissionRevision.create({
          id: row.id,
          orgId: row.orgId,
          submissionId: row.submissionId,
          revisionNumber: row.revisionNumber,
          snapshot: row.snapshot as Record<string, unknown>,
          rosterSnapshot: row.rosterSnapshot as Array<{
            participantId: string;
            userId: string;
            role: string;
          }>,
          submittedByUserId: row.submittedByUserId,
          submissionType: row.submissionType as
            | "PARTICIPANT_FINAL"
            | "ADMIN_OVERRIDE"
            | "REOPENED_FINAL",
          reason: row.reason,
          createdAt: row.createdAt,
        })
      : null;
  }

  async listByChallenge(
    orgId: string,
    challengeId: string,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<Submission>; nextCursor: string | null }> {
    const take = limit + 1;
    const rows = await this.db(tx).submission.findMany({
      where: {
        orgId,
        challengeId,
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take,
    });
    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map(mapSubmission);
    return { items, nextCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null };
  }

  async countAssets(submissionId: string, tx?: Transaction): Promise<number> {
    return this.db(tx).submissionAsset.count({ where: { submissionId } });
  }

  async saveAsset(asset: SubmissionAsset, tx?: Transaction): Promise<void> {
    const p = asset.toProps();
    await this.db(tx).submissionAsset.upsert({
      where: { id: p.id },
      create: { ...p },
      update: {
        status: p.status,
        publicId: p.publicId,
        secureUrl: p.secureUrl,
        width: p.width,
        height: p.height,
        bytes: p.bytes,
        errorMessage: p.errorMessage,
        updatedAt: p.updatedAt,
      },
    });
  }

  async trySaveAssetWithinLimit(
    asset: SubmissionAsset,
    maxAssets: number,
    tx: Transaction,
  ): Promise<boolean> {
    const input = asset.toProps();
    const locked = await this.db(tx).$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM submissions
      WHERE id = ${input.submissionId}::uuid
        AND org_id = ${input.orgId}::uuid
      FOR UPDATE
    `;
    if (!locked[0]) return false;

    const count = await this.countAssets(input.submissionId, tx);
    if (count >= maxAssets) return false;

    await this.db(tx).submissionAsset.create({
      data: { ...input, sortOrder: count },
    });
    return true;
  }

  async findAsset(
    orgId: string,
    assetId: string,
    tx?: Transaction,
  ): Promise<SubmissionAsset | null> {
    const row = await this.db(tx).submissionAsset.findFirst({
      where: { id: assetId, orgId },
    });
    return row ? mapAsset(row) : null;
  }

  async deleteAsset(orgId: string, assetId: string, tx?: Transaction): Promise<void> {
    await this.db(tx).submissionAsset.deleteMany({ where: { id: assetId, orgId } });
  }

  async listAssets(
    submissionId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<SubmissionAsset>> {
    const rows = await this.db(tx).submissionAsset.findMany({
      where: { submissionId },
      orderBy: { sortOrder: "asc" },
    });
    return rows.map(mapAsset);
  }
}
