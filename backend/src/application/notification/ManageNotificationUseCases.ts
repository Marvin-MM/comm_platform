import type {
  NotificationPage,
  NotificationRepository,
} from "../../domain/notification/ports/NotificationRepository";
import type { NotificationCategory } from "../../domain/notification/entities/Notification";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  NotFoundError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

/**
 * Notification reads and read-state changes (§16, §19).
 *
 * There is no capability check anywhere in this file, and that is deliberate rather than an
 * omission: a notification belongs to exactly one user, and `notifications_select` already
 * restricts every row to `current_user_id()`. Adding an application-level owner test would
 * duplicate the boundary that actually enforces it and invite the two to drift. What the use
 * cases do enforce is that a caller exists at all — an anonymous request must be refused
 * before it reaches a query whose predicate would silently match nothing.
 */

const MAX_PAGE = 50;

export class ListMyNotificationsUseCase {
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: {
    userId: string | null;
    after?: string | null;
    first?: number | null;
    unreadOnly?: boolean | null;
    category?: NotificationCategory | null;
  }): Promise<Result<NotificationPage, DomainError>> {
    if (!input.userId) return err(new UnauthorizedError("Not authenticated"));

    const first = Math.min(Math.max(input.first ?? 20, 1), MAX_PAGE);
    return this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      async (tx) =>
        ok(
          await this.notifications.listForUser(
            input.userId!,
            {
              after: input.after ?? null,
              first,
              unreadOnly: input.unreadOnly ?? false,
              category: input.category ?? null,
            },
            tx,
          ),
        ),
    );
  }
}

export class CountUnreadNotificationsUseCase {
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(userId: string | null): Promise<Result<number, DomainError>> {
    if (!userId) return err(new UnauthorizedError("Not authenticated"));
    return this.uow.run({ userId, orgId: null, isSuperadmin: false }, async (tx) =>
      ok(await this.notifications.countUnread(userId, tx)),
    );
  }
}

export class MarkNotificationReadUseCase {
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    userId: string | null;
    notificationId: string;
  }): Promise<Result<{ unreadCount: number }, DomainError>> {
    if (!input.userId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    return this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      async (tx) => {
        const changed = await this.notifications.markRead(
          input.userId!,
          input.notificationId,
          now,
          tx,
        );

        if (!changed) {
          // Either it is not this user's notification, or it was already read. Distinguish
          // the two by a scoped read: reporting NOT_FOUND for an already-read notification
          // would make a double-click look like an error, while reporting success for a
          // notification the caller does not own would confirm that someone else's id exists.
          const existing = await this.notifications.findById(
            input.userId!,
            input.notificationId,
            tx,
          );
          if (!existing) return err(new NotFoundError("Notification not found"));
        }

        // The caller updates a badge from this, so return the authoritative count rather than
        // letting the client decrement and drift across tabs.
        return ok({ unreadCount: await this.notifications.countUnread(input.userId!, tx) });
      },
    );
  }
}

export class MarkAllNotificationsReadUseCase {
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(userId: string | null): Promise<Result<{ marked: number }, DomainError>> {
    if (!userId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();
    return this.uow.run({ userId, orgId: null, isSuperadmin: false }, async (tx) =>
      ok({ marked: await this.notifications.markAllRead(userId, now, tx) }),
    );
  }
}
