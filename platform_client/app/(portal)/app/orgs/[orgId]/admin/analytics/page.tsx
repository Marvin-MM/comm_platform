import { DashboardStatCard } from "@/components/analytics/dashboard-stat-card";
import { ExportButton } from "@/components/analytics/export-button";
import { ExportJobButton } from "@/components/analytics/export-job-button";
import { ErrorState } from "@/components/shared/error-state";
import { serverGraphql } from "@/lib/graphql/server-fetch";

type Props = { params: Promise<{ orgId: string }> };

export default async function AnalyticsPage({ params }: Props) {
  const { orgId } = await params;
  const res = await serverGraphql<{
    orgDashboard: {
      memberCount: number;
      challengeCount: number;
      submissionCount: number;
      teamCount: number;
      engagementScore: number;
      computedAt: string | null;
      source: string;
    };
  }>(
    `query OrgDashboard($orgId: ID!) {
      orgDashboard(orgId: $orgId) {
        memberCount challengeCount submissionCount teamCount
        engagementScore computedAt source
      }
    }`,
    { variables: { orgId }, withCredentials: true, revalidate: false },
  );

  if (!res.data?.orgDashboard) {
    return (
      <ErrorState
        message={res.errors?.[0]?.message ?? "Analytics unavailable"}
      />
    );
  }

  const d = res.data.orgDashboard;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-xl font-bold">Analytics</h2>
        <div className="flex flex-wrap gap-2">
          <ExportButton
            filename={`org-${orgId}-dashboard.csv`}
            rows={[
              {
                memberCount: d.memberCount,
                challengeCount: d.challengeCount,
                teamCount: d.teamCount,
                submissionCount: d.submissionCount,
                engagementScore: d.engagementScore,
                source: d.source,
                computedAt: d.computedAt ?? "",
              },
            ]}
          />
          <ExportJobButton orgId={orgId} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardStatCard label="Members" value={d.memberCount} />
        <DashboardStatCard label="Challenges" value={d.challengeCount} />
        <DashboardStatCard label="Teams" value={d.teamCount} />
        <DashboardStatCard label="Submissions" value={d.submissionCount} />
      </div>
    </div>
  );
}
