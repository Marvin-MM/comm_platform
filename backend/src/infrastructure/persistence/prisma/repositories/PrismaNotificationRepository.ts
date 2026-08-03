import type {
  NotificationPage,
  NotificationRepository,
} from "../../../../domain/notification/ports/NotificationRepository";
import {
  Notification,
  type NotificationCategory,
} from "../../../../domain/notification/entities/Notification";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

interface Row {
  id: string;
  userId: string;
  orgId: string | null;
  challengeId: string | null;
  category: string;
  title: string;
  body: string | null;
  linkPath: string | null;
  readAt: Date | null;
  dedupeKey: string;
  createdAt: Date;
}

function map(row: Row): Notification {
  return Notification.create({
    ...row,
    category: row.category as NotificationCategory,
  });
}

export class PrismaNotificationRepository implements NotificationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  /**
   * `createMany` with `skipDuplicates` rather than a read-then-insert.
   *
   * Two reasons. It makes redelivery a no-op at the unique index instead of in a check that
   * another worker can race between. And `createMany` emits no `RETURNING`, so the insert does
   * not also evaluate the SELECT policy — `notifications_select` is scoped to
   * `current_user_id()`, and the writer here is the outbox worker running as a system actor
   * with no user principal, so a read-back would fail with 42501 even though the write is
   * authorised.
   */
  async append(notification: Notification, tx?: Transaction): Promise<boolean> {
    const props = notification.toProps();
    const result = await this.db(tx).notification.createMany({
      data: [props],
      skipDuplicates: true,
    });
    return result.count > 0;
  }

  async listForUser(
    userId: string,
    options: {
      after?: string | null;
      first: number;
      unreadOnly?: boolean;
      category?: NotificationCategory | null;
    },
    tx?: Transaction,
  ): Promise<NotificationPage> {
    const take = Math.min(Math.max(options.first, 1), 100);
    const rows = await this.db(tx).notification.findMany({
      where: {
        userId,
        ...(options.unreadOnly ? { readAt: null } : {}),
        ...(options.category ? { category: options.category } : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      // One extra row decides `nextCursor` without a second count query.
      take: take + 1,
      ...(options.after ? { cursor: { id: options.after }, skip: 1 } : {}),
    });

    const page = rows.slice(0, take);
    return {
      items: page.map(map),
      nextCursor: rows.length > take ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  async countUnread(userId: string, tx?: Transaction): Promise<number> {
    return this.db(tx).notification.count({ where: { userId, readAt: null } });
  }

  async findById(
    userId: string,
    id: string,
    tx?: Transaction,
  ): Promise<Notification | null> {
    const row = await this.db(tx).notification.findFirst({ where: { id, userId } });
    return row ? map(row) : null;
  }

  /**
   * Conditional on still being unread, so a concurrent second call reports `false` rather than
   * silently overwriting the first timestamp. The row-level trigger also refuses to change a
   * non-null `read_at`; this keeps the common path from raising.
   */
  async markRead(
    userId: string,
    id: string,
    at: Date,
    tx?: Transaction,
  ): Promise<boolean> {
    const result = await this.db(tx).notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: at },
    });
    return result.count > 0;
  }

  async markAllRead(userId: string, at: Date, tx?: Transaction): Promise<number> {
    const result = await this.db(tx).notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: at },
    });
    return result.count;
  }
}
