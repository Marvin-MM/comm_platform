"use client";

import { useLeaderboardQuery } from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { LeaderboardLiveIndicator } from "./leaderboard-live-indicator";
import { Skeleton } from "@/components/ui/skeleton";
import { useChallengeRealtime } from "@/lib/backend/subscriptions/use-challenge-realtime";

export function LeaderboardTable({
  orgId,
  challengeId,
  autoRefresh,
}: {
  orgId: string;
  challengeId: string;
  autoRefresh: boolean;
}) {
  const realtime = useChallengeRealtime(orgId, challengeId, autoRefresh);
  const query = useLeaderboardQuery(
    { orgId, challengeId },
    {
      queryKey: queryKeys.leaderboard(orgId, challengeId),
      // Polling remains a bounded recovery path when SSE is unavailable or
      // disconnected. Connected streams reconcile through exact invalidation.
      refetchInterval:
        autoRefresh && !realtime.live ? 30_000 : false,
      refetchOnWindowFocus: true,
    },
  );

  if (query.isLoading) {
    return <Skeleton className="h-48 w-full rounded-xl" />;
  }
  if (query.isError) {
    return (
      <ErrorState
        message={mapGraphqlError(query.error)}
        onRetry={() => query.refetch()}
      />
    );
  }

  const rows = query.data?.leaderboard ?? [];

  return (
    <div className="space-y-3">
      <LeaderboardLiveIndicator
        connectionState={realtime.connectionState}
        configured={realtime.configured}
        isFetching={query.isFetching}
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No scores yet"
          description="Leaderboard rows appear after judges submit scores and results are computed."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b bg-muted/80 backdrop-blur">
              <tr>
                <th className="px-4 py-3 font-medium">Rank</th>
                <th className="px-4 py-3 font-medium">Submission</th>
                <th className="px-4 py-3 font-medium">Score</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.submissionId} className="border-b last:border-0">
                  <td className="px-4 py-3 tabular-nums font-semibold">
                    {row.rank}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {row.submissionId}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {row.totalScore.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
