import type {
  AnalyticsReadModel,
  OrgDashboardSnapshot,
} from "../../../../domain/analytics/ports/AnalyticsReadModel";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

export class PrismaAnalyticsReadModel implements AnalyticsReadModel {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async getOrgDashboard(
    orgId: string,
    tx?: Transaction,
  ): Promise<OrgDashboardSnapshot | null> {
    const row = await this.db(tx).orgAnalyticsRollup.findUnique({ where: { orgId } });
    if (!row) return null;
    return {
      memberCount: row.memberCount,
      challengeCount: row.challengeCount,
      submissionCount: row.submissionCount,
      teamCount: row.teamCount,
      engagementScore: row.engagementScore,
      computedAt: row.computedAt,
    };
  }

  async upsertOrgDashboard(
    orgId: string,
    snapshot: OrgDashboardSnapshot,
    id: string,
    tx?: Transaction,
  ): Promise<void> {
    await this.db(tx).orgAnalyticsRollup.upsert({
      where: { orgId },
      create: {
        id,
        orgId,
        memberCount: snapshot.memberCount,
        challengeCount: snapshot.challengeCount,
        submissionCount: snapshot.submissionCount,
        teamCount: snapshot.teamCount,
        engagementScore: snapshot.engagementScore,
        computedAt: snapshot.computedAt ?? new Date(),
      },
      update: {
        memberCount: snapshot.memberCount,
        challengeCount: snapshot.challengeCount,
        submissionCount: snapshot.submissionCount,
        teamCount: snapshot.teamCount,
        engagementScore: snapshot.engagementScore,
        computedAt: snapshot.computedAt ?? new Date(),
      },
    });
  }
}
