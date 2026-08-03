import type { JudgingPolicyRepository } from "../../../../domain/judging/ports/JudgingPorts";
import {
  JudgingPolicy,
  type DisqualificationHandling,
  type JudgeNormalization,
  type JudgingMethod,
  type JudgingPolicyStatus,
  type MissingScoreTreatment,
  type TieBreakRule,
} from "../../../../domain/judging/entities/JudgingPolicy";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

interface PolicyRow {
  id: string;
  orgId: string;
  challengeId: string;
  roundId: string;
  versionNumber: number;
  status: string;
  method: string;
  trimFraction: number;
  minimumCompletedJudges: number;
  missingScoreTreatment: string;
  judgeNormalization: string;
  tieBreakSequence: string[];
  decimalPlaces: number;
  disqualificationHandling: string;
  finalistCount: number | null;
  blindJudging: boolean;
  createdByUserId: string;
  activatedAt: Date | null;
  retiredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function mapPolicy(row: PolicyRow): JudgingPolicy {
  return JudgingPolicy.create({
    id: row.id,
    orgId: row.orgId,
    challengeId: row.challengeId,
    roundId: row.roundId,
    versionNumber: row.versionNumber,
    status: row.status as JudgingPolicyStatus,
    method: row.method as JudgingMethod,
    trimFraction: row.trimFraction,
    minimumCompletedJudges: row.minimumCompletedJudges,
    missingScoreTreatment: row.missingScoreTreatment as MissingScoreTreatment,
    judgeNormalization: row.judgeNormalization as JudgeNormalization,
    tieBreakSequence: row.tieBreakSequence as TieBreakRule[],
    decimalPlaces: row.decimalPlaces,
    disqualificationHandling:
      row.disqualificationHandling as DisqualificationHandling,
    finalistCount: row.finalistCount,
    blindJudging: row.blindJudging,
    createdByUserId: row.createdByUserId,
    activatedAt: row.activatedAt,
    retiredAt: row.retiredAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export class PrismaJudgingPolicyRepository implements JudgingPolicyRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async findActive(
    orgId: string,
    challengeId: string,
    roundId: string,
    tx?: Transaction,
  ): Promise<JudgingPolicy | null> {
    const row = await this.db(tx).judgingPolicy.findFirst({
      where: { orgId, challengeId, roundId, status: "ACTIVE" },
    });
    return row ? mapPolicy(row) : null;
  }

  async anyActiveBlindJudging(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<boolean> {
    // `count` rather than fetching the policies: the caller needs a yes/no, and a blind that
    // depends on reading every policy row would get slower exactly as a challenge grows.
    const matches = await this.db(tx).judgingPolicy.count({
      where: { orgId, challengeId, status: "ACTIVE", blindJudging: true },
    });
    return matches > 0;
  }

  async findDraft(
    orgId: string,
    challengeId: string,
    roundId: string,
    tx?: Transaction,
  ): Promise<JudgingPolicy | null> {
    const row = await this.db(tx).judgingPolicy.findFirst({
      where: { orgId, challengeId, roundId, status: "DRAFT" },
    });
    return row ? mapPolicy(row) : null;
  }

  async findById(
    orgId: string,
    policyId: string,
    tx?: Transaction,
  ): Promise<JudgingPolicy | null> {
    const row = await this.db(tx).judgingPolicy.findFirst({
      where: { id: policyId, orgId },
    });
    return row ? mapPolicy(row) : null;
  }

  async nextVersionNumber(
    challengeId: string,
    roundId: string,
    tx?: Transaction,
  ): Promise<number> {
    const highest = await this.db(tx).judgingPolicy.findFirst({
      where: { challengeId, roundId },
      orderBy: { versionNumber: "desc" },
      select: { versionNumber: true },
    });
    return (highest?.versionNumber ?? 0) + 1;
  }

  async saveDraft(policy: JudgingPolicy, tx?: Transaction): Promise<void> {
    const p = policy.toProps();
    const data = {
      orgId: p.orgId,
      challengeId: p.challengeId,
      roundId: p.roundId,
      versionNumber: p.versionNumber,
      status: p.status,
      method: p.method,
      trimFraction: p.trimFraction,
      minimumCompletedJudges: p.minimumCompletedJudges,
      missingScoreTreatment: p.missingScoreTreatment,
      judgeNormalization: p.judgeNormalization,
      tieBreakSequence: [...p.tieBreakSequence],
      decimalPlaces: p.decimalPlaces,
      disqualificationHandling: p.disqualificationHandling,
      finalistCount: p.finalistCount,
      blindJudging: p.blindJudging,
      createdByUserId: p.createdByUserId,
      updatedAt: p.updatedAt,
    };
    // `create` would emit INSERT ... RETURNING, which also evaluates the SELECT policy; the
    // write policy is org-admin so that is satisfied here, but keeping to the same
    // no-RETURNING discipline as the other governed tables avoids a latent trap.
    await this.db(tx).judgingPolicy.upsert({
      where: { id: p.id },
      create: { id: p.id, ...data, createdAt: p.createdAt },
      update: data,
    });
  }

  /**
   * Retires the current ACTIVE version and promotes the draft.
   *
   * Ordering matters: the `one active per round` partial unique index would reject the
   * promotion if the previous version were still ACTIVE, so retirement happens first, in the
   * caller's transaction, making the pair atomic.
   */
  async activate(
    orgId: string,
    policyId: string,
    at: Date,
    tx?: Transaction,
  ): Promise<boolean> {
    const db = this.db(tx);
    const draft = await db.judgingPolicy.findFirst({
      where: { id: policyId, orgId, status: "DRAFT" },
    });
    if (!draft) return false;

    await db.judgingPolicy.updateMany({
      where: {
        orgId,
        challengeId: draft.challengeId,
        roundId: draft.roundId,
        status: "ACTIVE",
      },
      data: { status: "RETIRED", retiredAt: at, updatedAt: at },
    });

    const promoted = await db.judgingPolicy.updateMany({
      where: { id: policyId, status: "DRAFT" },
      data: { status: "ACTIVE", activatedAt: at, updatedAt: at },
    });
    return promoted.count === 1;
  }
}
