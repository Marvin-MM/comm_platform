import { DashboardStatCard } from "@/components/analytics/dashboard-stat-card";
import { ErrorState } from "@/components/shared/error-state";
import { serverGraphql } from "@/lib/graphql/server-fetch";

type Props = { params: Promise<{ orgId: string }> };

export default async function AdminDashboardPage({ params }: Props) {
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
        title="Dashboard unavailable"
        message={res.errors?.[0]?.message ?? "Could not load analytics rollup"}
      />
    );
  }

  const d = res.data.orgDashboard;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-xl font-bold">Admin dashboard</h2>
        <p className="text-sm text-muted-foreground">
          Live rollup · source {d.source}
          {d.computedAt
            ? ` · computed ${new Date(d.computedAt).toLocaleString()}`
            : ""}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardStatCard label="Members" value={d.memberCount} />
        <DashboardStatCard label="Challenges" value={d.challengeCount} />
        <DashboardStatCard label="Teams" value={d.teamCount} />
        <DashboardStatCard label="Submissions" value={d.submissionCount} />
      </div>
      <DashboardStatCard
        label="Engagement score"
        value={d.engagementScore.toFixed(2)}
        className="max-w-xs"
      />
    </div>
  );
}
