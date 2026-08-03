import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";

export interface OrgDashboardSnapshot {
  readonly memberCount: number;
  readonly challengeCount: number;
  readonly submissionCount: number;
  readonly teamCount: number;
  readonly engagementScore: number;
  readonly computedAt: Date | null;
}

export interface AnalyticsReadModel {
  getOrgDashboard(orgId: string, tx?: Transaction): Promise<OrgDashboardSnapshot | null>;
  upsertOrgDashboard(
    orgId: string,
    snapshot: OrgDashboardSnapshot,
    id: string,
    tx?: Transaction,
  ): Promise<void>;
}
