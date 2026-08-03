import type { NotificationRepository } from "../../domain/notification/ports/NotificationRepository";
import type { NotificationAudienceQuery } from "../../domain/notification/ports/NotificationAudienceQuery";
import {
  Notification,
  isSafeNotificationLink,
  type NotificationCategory,
} from "../../domain/notification/entities/Notification";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { Logger } from "../../shared/logging/logger";

/**
 * Turns a committed domain event into per-user notifications (§16, §19).
 *
 * Invoked from the outbox worker, never from the request that produced the event, so a
 * notification cannot exist for something that rolled back. That also means delivery is
 * at-least-once: the same event may arrive several times, so every write is keyed by a
 * `dedupeKey` derived from the event rather than from the attempt.
 *
 * Fan-out is paged and each page is its own transaction. Writing an announcement to fifty
 * thousand participants in one transaction would hold a connection for the duration, block
 * autovacuum on the table, and lose all of it to a single failure near the end. Paging trades
 * atomicity across the whole audience — which nobody observes, since notifications are
 * independent — for bounded work and resumability.
 */

const PAGE = 500;

export interface FanoutOutcome {
  readonly created: number;
  readonly skipped: number;
}

interface NotificationTemplate {
  readonly category: NotificationCategory;
  readonly title: string;
  readonly body: string | null;
  readonly linkPath: string | null;
  readonly orgId: string | null;
  readonly challengeId: string | null;
  /**
   * Identifies the event, not the delivery. Two attempts at the same event must produce the
   * same key or redelivery duplicates the badge.
   */
  readonly dedupeKey: string;
}

export class NotificationFanout {
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly audience: NotificationAudienceQuery,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly logger: Logger,
  ) {}

  /** Delivers to a known set of users — the small, common case. */
  async toUsers(
    userIds: ReadonlyArray<string>,
    template: NotificationTemplate,
  ): Promise<FanoutOutcome> {
    const unique = [...new Set(userIds)].filter((id) => id.length > 0);
    if (unique.length === 0) return { created: 0, skipped: 0 };
    return this.write(unique, template);
  }

  /** Delivers to every approved participant of a challenge, paged. */
  async toChallengeParticipants(
    challengeId: string,
    template: NotificationTemplate,
  ): Promise<FanoutOutcome> {
    return this.paged(template, (after, tx) =>
      this.audience.challengeParticipantIds(challengeId, { after, limit: PAGE }, tx),
    );
  }

  /** Delivers to every active member of an organization, paged. */
  async toOrganizationMembers(
    orgId: string,
    template: NotificationTemplate,
  ): Promise<FanoutOutcome> {
    return this.paged(template, (after, tx) =>
      this.audience.organizationMemberIds(orgId, { after, limit: PAGE }, tx),
    );
  }

  async toTeam(teamId: string, template: NotificationTemplate): Promise<FanoutOutcome> {
    const members = await this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      (tx) => this.audience.teamMemberIds(teamId, tx),
    );
    return this.toUsers(members, template);
  }

  async toChallengeJudges(
    challengeId: string,
    template: NotificationTemplate,
  ): Promise<FanoutOutcome> {
    const judges = await this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      (tx) => this.audience.challengeJudgeIds(challengeId, tx),
    );
    return this.toUsers(judges, template);
  }

  private async paged(
    template: NotificationTemplate,
    fetch: (
      after: string | null,
      tx: Parameters<Parameters<UnitOfWork["run"]>[1]>[0],
    ) => Promise<ReadonlyArray<string>>,
  ): Promise<FanoutOutcome> {
    let after: string | null = null;
    let created = 0;
    let skipped = 0;

    for (;;) {
      const page: ReadonlyArray<string> = await this.uow.run(
        { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
        (tx) => fetch(after, tx),
      );
      if (page.length === 0) break;

      const outcome = await this.write(page, template);
      created += outcome.created;
      skipped += outcome.skipped;

      if (page.length < PAGE) break;
      after = page[page.length - 1] ?? null;
      if (!after) break;
    }

    return { created, skipped };
  }

  private async write(
    userIds: ReadonlyArray<string>,
    template: NotificationTemplate,
  ): Promise<FanoutOutcome> {
    // Drop rather than store an unsafe link: the row would be refused by the CHECK constraint
    // and dead-letter the whole event, when the notification itself is still worth delivering.
    const linkPath =
      template.linkPath && isSafeNotificationLink(template.linkPath)
        ? template.linkPath
        : null;
    if (template.linkPath && !linkPath) {
      this.logger.warn(
        { category: template.category },
        "Dropped an unsafe notification link path",
      );
    }

    const now = this.clock.now();

    return this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        let created = 0;
        for (const userId of userIds) {
          const inserted = await this.notifications.append(
            Notification.create({
              id: this.ids.generate(),
              userId,
              orgId: template.orgId,
              challengeId: template.challengeId,
              category: template.category,
              title: template.title,
              body: template.body,
              linkPath,
              readAt: null,
              dedupeKey: template.dedupeKey,
              createdAt: now,
            }),
            tx,
          );
          if (inserted) created += 1;
        }
        return { created, skipped: userIds.length - created };
      },
    );
  }
}
