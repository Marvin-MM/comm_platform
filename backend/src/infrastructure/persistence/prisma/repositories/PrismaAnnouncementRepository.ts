import type { AnnouncementRepository } from "../../../../domain/announcement/ports/AnnouncementRepository";
import { Announcement } from "../../../../domain/announcement/entities/Announcement";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

export class PrismaAnnouncementRepository implements AnnouncementRepository {
  constructor(private readonly prisma: PrismaClient) {}
  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async save(a: Announcement, tx?: Transaction): Promise<void> {
    const p = a.toProps();
    await this.db(tx).announcement.upsert({
      where: { id: p.id },
      create: p,
      update: {
        title: p.title,
        body: p.body,
        updatedAt: p.updatedAt,
      },
    });
  }

  async findById(
    orgId: string,
    id: string,
    tx?: Transaction,
  ): Promise<Announcement | null> {
    const row = await this.db(tx).announcement.findFirst({ where: { id, orgId } });
    return row ? Announcement.create(row) : null;
  }

  async delete(orgId: string, id: string, tx?: Transaction): Promise<void> {
    await this.db(tx).announcement.deleteMany({ where: { id, orgId } });
  }

  async list(
    orgId: string,
    challengeId: string | null,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<Announcement>; nextCursor: string | null }> {
    const take = limit + 1;
    const rows = await this.db(tx).announcement.findMany({
      where: {
        orgId,
        ...(challengeId ? { challengeId } : {}),
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take,
    });
    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map((r) =>
      Announcement.create(r),
    );
    return { items, nextCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null };
  }
}
