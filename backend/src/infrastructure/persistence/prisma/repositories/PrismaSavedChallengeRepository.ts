import type {
  SavedChallengeEntry,
  SavedChallengeRepository,
} from "../../../../domain/engagement/ports/SavedChallengeRepository";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

export class PrismaSavedChallengeRepository implements SavedChallengeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async listForUser(
    userId: string,
    options: { after?: string | null; first: number },
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<SavedChallengeEntry>; nextCursor: string | null }> {
    const take = Math.min(Math.max(options.first, 1), 100);
    const rows = await this.db(tx).savedChallenge.findMany({
      where: { userId },
      select: { id: true, challengeId: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: take + 1,
      ...(options.after ? { cursor: { id: options.after }, skip: 1 } : {}),
    });

    const page = rows.slice(0, take);
    return {
      items: page,
      nextCursor: rows.length > take ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  /**
   * Idempotent through `skipDuplicates` on the unique `(user_id, challenge_id)` index.
   *
   * A read-then-insert would race two taps from two devices into a unique violation; letting
   * the index absorb the repeat means saving twice is simply saved.
   */
  async save(
    id: string,
    userId: string,
    challengeId: string,
    at: Date,
    tx?: Transaction,
  ): Promise<void> {
    await this.db(tx).savedChallenge.createMany({
      data: [{ id, userId, challengeId, createdAt: at }],
      skipDuplicates: true,
    });
  }

  async remove(
    userId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<boolean> {
    const result = await this.db(tx).savedChallenge.deleteMany({
      where: { userId, challengeId },
    });
    return result.count > 0;
  }

  async savedChallengeIds(
    userId: string,
    challengeIds: ReadonlyArray<string>,
    tx?: Transaction,
  ): Promise<ReadonlySet<string>> {
    if (challengeIds.length === 0) return new Set();
    const rows = await this.db(tx).savedChallenge.findMany({
      where: { userId, challengeId: { in: [...challengeIds] } },
      select: { challengeId: true },
    });
    return new Set(rows.map((row) => row.challengeId));
  }
}
