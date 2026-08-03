"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { mapGraphqlError } from "@/lib/backend/errors";
import { queryKeys } from "@/lib/backend/query-keys";
import { usePublishedResultSnapshotQuery } from "@/lib/graphql/generated/hooks";

/**
 * Official standings — immutable published snapshot only.
 * Do not render live mutable judge scores as official results.
 */
export function PublishedResults({
  orgId,
  challengeId,
}: {
  orgId: string;
  challengeId: string;
}) {
  const query = usePublishedResultSnapshotQuery(
    { orgId, challengeId },
    {
      queryKey: queryKeys.challengeResults(orgId, challengeId),
    },
  );

  if (query.isLoading) return <Skeleton className="h-40 w-full rounded-xl" />;
  if (query.isError) {
    return <ErrorState message={mapGraphqlError(query.error)} />;
  }

  const snap = query.data?.publishedResultSnapshot;
  if (!snap) {
    return (
      <EmptyState
        title="Official results not published"
        description="Standings appear here only after organizers publish an immutable result snapshot. Live judging scores are not official results."
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="text-sm text-muted-foreground">
        Snapshot v{snap.versionNumber}
        {snap.publishedAt
          ? ` · published ${new Date(snap.publishedAt).toLocaleString()}`
          : null}
        {snap.reason ? ` · ${snap.reason}` : null}
      </div>
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-muted/50">
            <tr>
              <th className="px-4 py-3 font-medium">Rank</th>
              <th className="px-4 py-3 font-medium">Submission</th>
              <th className="px-4 py-3 font-medium">Score</th>
              <th className="px-4 py-3 font-medium">Judges</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {snap.entries.map((e) => (
              <tr key={e.id} className="border-b last:border-0">
                <td className="px-4 py-3 tabular-nums font-semibold">
                  {e.rank}
                </td>
                <td className="px-4 py-3 font-mono text-xs">
                  {e.submissionId}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {e.aggregateScore.toFixed(2)}
                </td>
                <td className="px-4 py-3 tabular-nums">{e.judgeCount}</td>
                <td className="px-4 py-3">
                  {e.disqualified ? "Disqualified" : "Included"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
