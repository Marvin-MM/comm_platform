import type { ChallengeRoundRepository } from "../../../../domain/challenge/ports/ChallengeRoundRepository";
import { ChallengeRound } from "../../../../domain/challenge/entities/ChallengeRound";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

export class PrismaChallengeRoundRepository implements ChallengeRoundRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async save(round: ChallengeRound, tx?: Transaction): Promise<void> {
    const p = round.toProps();
    await this.db(tx).challengeRound.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        orgId: p.orgId,
        challengeId: p.challengeId,
        sequence: p.sequence,
        name: p.name,
        submissionOpensAt: p.submissionOpensAt,
        submissionClosesAt: p.submissionClosesAt,
        judgingOpensAt: p.judgingOpensAt,
        judgingClosesAt: p.judgingClosesAt,
        plannedResultsAt: p.plannedResultsAt,
        version: p.version,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      },
      update: {
        name: p.name,
        sequence: p.sequence,
        submissionOpensAt: p.submissionOpensAt,
        submissionClosesAt: p.submissionClosesAt,
        judgingOpensAt: p.judgingOpensAt,
        judgingClosesAt: p.judgingClosesAt,
        plannedResultsAt: p.plannedResultsAt,
        version: p.version,
        updatedAt: p.updatedAt,
      },
    });
  }

  async listByChallenge(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengeRound>> {
    const rows = await this.db(tx).challengeRound.findMany({
      where: { orgId, challengeId },
      orderBy: { sequence: "asc" },
    });
    return rows.map(mapRound);
  }

  async findPrimary(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ChallengeRound | null> {
    const row = await this.db(tx).challengeRound.findFirst({
      where: { orgId, challengeId },
      orderBy: { sequence: "asc" },
    });
    return row ? mapRound(row) : null;
  }

  async findById(
    orgId: string,
    roundId: string,
    tx?: Transaction,
  ): Promise<ChallengeRound | null> {
    const row = await this.db(tx).challengeRound.findFirst({
      where: { id: roundId, orgId },
    });
    return row ? mapRound(row) : null;
  }

  async updateIfVersion(
    round: ChallengeRound,
    expectedVersion: number,
    tx?: Transaction,
  ): Promise<boolean> {
    const p = round.toProps();
    const result = await this.db(tx).challengeRound.updateMany({
      where: { id: p.id, orgId: p.orgId, version: expectedVersion },
      data: {
        sequence: p.sequence,
        name: p.name,
        submissionOpensAt: p.submissionOpensAt,
        submissionClosesAt: p.submissionClosesAt,
        judgingOpensAt: p.judgingOpensAt,
        judgingClosesAt: p.judgingClosesAt,
        plannedResultsAt: p.plannedResultsAt,
        version: p.version,
        updatedAt: p.updatedAt,
      },
    });
    return result.count === 1;
  }

  async deleteIfVersion(
    orgId: string,
    roundId: string,
    expectedVersion: number,
    tx?: Transaction,
  ): Promise<boolean> {
    const result = await this.db(tx).challengeRound.deleteMany({
      where: { id: roundId, orgId, version: expectedVersion },
    });
    return result.count === 1;
  }
}

function mapRound(row: {
  id: string;
  orgId: string;
  challengeId: string;
  sequence: number;
  name: string;
  submissionOpensAt: Date | null;
  submissionClosesAt: Date | null;
  judgingOpensAt: Date | null;
  judgingClosesAt: Date | null;
  plannedResultsAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}): ChallengeRound {
  return ChallengeRound.create(row);
}
