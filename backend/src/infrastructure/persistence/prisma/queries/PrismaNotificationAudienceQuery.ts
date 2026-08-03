import type { NotificationAudienceQuery } from "../../../../domain/notification/ports/NotificationAudienceQuery";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

/**
 * Audience resolution for notification fan-out.
 *
 * Every query is keyed and ordered by `user_id` rather than by a timestamp. Paging on a
 * monotonic, unique column means a page boundary cannot skip or repeat a recipient when rows
 * are inserted mid-fan-out — with a `created_at` cursor, two participants registering in the
 * same millisecond can straddle the boundary and one silently misses the notification.
 */
export class PrismaNotificationAudienceQuery implements NotificationAudienceQuery {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async challengeParticipantIds(
    challengeId: string,
    options: { after?: string | null; limit: number },
    tx?: Transaction,
  ): Promise<ReadonlyArray<string>> {
    const rows = await this.db(tx).challengeParticipant.findMany({
      where: {
        challengeId,
        // A withdrawn or disqualified participant is no longer part of the conversation.
        status: "ACTIVE",
        ...(options.after ? { userId: { gt: options.after } } : {}),
      },
      select: { userId: true },
      orderBy: { userId: "asc" },
      take: options.limit,
    });
    return rows.map((row) => row.userId);
  }

  async organizationMemberIds(
    orgId: string,
    options: { after?: string | null; limit: number },
    tx?: Transaction,
  ): Promise<ReadonlyArray<string>> {
    const rows = await this.db(tx).orgMembership.findMany({
      where: {
        orgId,
        status: "ACTIVE",
        ...(options.after ? { userId: { gt: options.after } } : {}),
      },
      select: { userId: true },
      orderBy: { userId: "asc" },
      take: options.limit,
    });
    return rows.map((row) => row.userId);
  }

  async teamMemberIds(
    teamId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<string>> {
    const rows = await this.db(tx).teamMembership.findMany({
      where: { teamId, status: "ACTIVE" },
      select: { participant: { select: { userId: true } } },
    });
    return rows.map((row) => row.participant.userId);
  }

  async challengeJudgeIds(
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<string>> {
    const rows = await this.db(tx).judgeAssignment.findMany({
      where: {
        challengeId,
        // A judge who declared a conflict has been removed from this challenge's work and
        // must not keep receiving its judging prompts.
        conflictStatus: { not: "DECLARED" },
      },
      select: { userId: true },
      distinct: ["userId"],
    });
    return rows.map((row) => row.userId);
  }
}
