import type { TicketPriority } from "../../../../domain/support/entities/SupportTicket";
import type { SupportTicketRepository } from "../../../../domain/support/ports/SupportTicketRepository";
import {
  SupportTicket,
  type TicketStatus,
} from "../../../../domain/support/entities/SupportTicket";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

function mapTicket(row: {
  id: string;
  userId: string;
  type: string;
  title: string;
  description: string;
  status: string;
  internalNotes: string | null;
  priority: string;
  assignedToUserId: string | null;
  assignedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): SupportTicket {
  return SupportTicket.create({
    ...row,
    status: row.status as TicketStatus,
    priority: row.priority as TicketPriority,
  });
}

export class PrismaSupportTicketRepository implements SupportTicketRepository {
  constructor(private readonly prisma: PrismaClient) {}
  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async save(ticket: SupportTicket, tx?: Transaction): Promise<void> {
    const p = ticket.toProps();
    const db = this.db(tx);
    const updated = await db.supportTicket.updateMany({
      where: { id: p.id },
      data: {
        status: p.status,
        internalNotes: p.internalNotes,
        priority: p.priority,
        assignedToUserId: p.assignedToUserId,
        assignedAt: p.assignedAt,
        updatedAt: p.updatedAt,
      },
    });
    if (updated.count === 0) {
      await db.supportTicket.create({ data: p });
    }
  }

  async findById(id: string, tx?: Transaction): Promise<SupportTicket | null> {
    const row = await this.db(tx).supportTicket.findUnique({ where: { id } });
    return row ? mapTicket(row) : null;
  }

  async listByUser(
    userId: string,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<SupportTicket>; nextCursor: string | null }> {
    const take = limit + 1;
    const rows = await this.db(tx).supportTicket.findMany({
      where: { userId, ...(cursor ? { id: { lt: cursor } } : {}) },
      orderBy: { id: "desc" },
      take,
    });
    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map(mapTicket);
    return { items, nextCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null };
  }

  async listAll(
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<SupportTicket>; nextCursor: string | null }> {
    const take = limit + 1;
    const rows = await this.db(tx).supportTicket.findMany({
      where: { ...(cursor ? { id: { lt: cursor } } : {}) },
      orderBy: { id: "desc" },
      take,
    });
    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map(mapTicket);
    return { items, nextCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null };
  }
}
