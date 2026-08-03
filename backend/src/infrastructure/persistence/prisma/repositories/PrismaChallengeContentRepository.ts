import type {
  ChallengeFaqRepository,
  ChallengePrizeRepository,
} from "../../../../domain/challenge/ports/ChallengeContentRepository";
import {
  ChallengeFaq,
  ChallengePrize,
} from "../../../../domain/challenge/entities/ChallengeContent";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

export class PrismaChallengePrizeRepository implements ChallengePrizeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async listByChallenge(
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengePrize>> {
    const rows = await this.db(tx).challengePrize.findMany({
      where: { challengeId },
      // Explicit ordering, then rank, then id. The trailing id keeps the order total, so a
      // list with two equally-positioned prizes does not shuffle between requests.
      orderBy: [{ position: "asc" }, { rank: "asc" }, { id: "asc" }],
    });
    return rows.map((row) => ChallengePrize.create(row));
  }

  async findById(
    orgId: string,
    id: string,
    tx?: Transaction,
  ): Promise<ChallengePrize | null> {
    const row = await this.db(tx).challengePrize.findFirst({ where: { id, orgId } });
    return row ? ChallengePrize.create(row) : null;
  }

  async save(prize: ChallengePrize, tx?: Transaction): Promise<void> {
    const p = prize.toProps();
    await this.db(tx).challengePrize.upsert({
      where: { id: p.id },
      create: p,
      update: {
        trackId: p.trackId,
        rank: p.rank,
        title: p.title,
        description: p.description,
        valueLabel: p.valueLabel,
        position: p.position,
        updatedAt: p.updatedAt,
      },
    });
  }

  async delete(orgId: string, id: string, tx?: Transaction): Promise<void> {
    // `deleteMany` rather than `delete`: it scopes by org in the predicate and does not throw
    // when the row is already gone, so a repeated delete is a no-op instead of an error.
    await this.db(tx).challengePrize.deleteMany({ where: { id, orgId } });
  }
}

export class PrismaChallengeFaqRepository implements ChallengeFaqRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async listByChallenge(
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengeFaq>> {
    const rows = await this.db(tx).challengeFaq.findMany({
      where: { challengeId },
      orderBy: [{ position: "asc" }, { id: "asc" }],
    });
    return rows.map((row) => ChallengeFaq.create(row));
  }

  async findById(
    orgId: string,
    id: string,
    tx?: Transaction,
  ): Promise<ChallengeFaq | null> {
    const row = await this.db(tx).challengeFaq.findFirst({ where: { id, orgId } });
    return row ? ChallengeFaq.create(row) : null;
  }

  async save(faq: ChallengeFaq, tx?: Transaction): Promise<void> {
    const p = faq.toProps();
    await this.db(tx).challengeFaq.upsert({
      where: { id: p.id },
      create: p,
      update: {
        question: p.question,
        answer: p.answer,
        position: p.position,
        updatedAt: p.updatedAt,
      },
    });
  }

  async delete(orgId: string, id: string, tx?: Transaction): Promise<void> {
    await this.db(tx).challengeFaq.deleteMany({ where: { id, orgId } });
  }
}
