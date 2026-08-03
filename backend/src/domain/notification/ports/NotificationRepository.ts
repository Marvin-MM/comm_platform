import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { Notification, NotificationCategory } from "../entities/Notification";

export interface NotificationPage {
  readonly items: ReadonlyArray<Notification>;
  readonly nextCursor: string | null;
}

export interface NotificationRepository {
  /**
   * Appends a notification, ignoring a repeat of the same logical event.
   *
   * Returns whether a row was actually created so the caller can tell a first delivery from a
   * redelivery without a second round trip. Idempotency is enforced by the unique
   * `(user_id, dedupe_key)` index rather than by a read-then-write, which would race.
   */
  append(notification: Notification, tx?: Transaction): Promise<boolean>;

  listForUser(
    userId: string,
    options: {
      readonly after?: string | null;
      readonly first: number;
      readonly unreadOnly?: boolean;
      readonly category?: NotificationCategory | null;
    },
    tx?: Transaction,
  ): Promise<NotificationPage>;

  countUnread(userId: string, tx?: Transaction): Promise<number>;

  findById(userId: string, id: string, tx?: Transaction): Promise<Notification | null>;

  markRead(userId: string, id: string, at: Date, tx?: Transaction): Promise<boolean>;

  /** Returns how many rows changed, so the caller can report a meaningful result. */
  markAllRead(userId: string, at: Date, tx?: Transaction): Promise<number>;
}
