"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { mapGraphqlError } from "@/lib/backend/errors";
import { queryKeys } from "@/lib/backend/query-keys";
import {
  usePrepareResultsQuery,
  useResultSnapshotQuery,
  useResultSnapshotVersionsQuery,
} from "@/lib/graphql/generated/hooks";
import { PublishResultsButton } from "./publish-results-button";
import { useState } from "react";

export function ResultPreparation({
  orgId,
  challengeId,
}: {
  orgId: string;
  challengeId: string;
}) {
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string | null>(
    null,
  );
  const preparation = usePrepareResultsQuery(
    { orgId, challengeId },
    {
      queryKey: queryKeys.resultPreparation(orgId, challengeId),
      refetchOnWindowFocus: true,
    },
  );
  const versions = useResultSnapshotVersionsQuery(
    { orgId, challengeId },
    {
      queryKey: queryKeys.resultSnapshotVersions(orgId, challengeId),
    },
  );
  const selectedSnapshot = useResultSnapshotQuery(
    { orgId, snapshotId: selectedSnapshotId ?? "" },
    {
      queryKey: queryKeys.resultSnapshot(orgId, selectedSnapshotId ?? ""),
      enabled: selectedSnapshotId !== null,
      staleTime: Infinity,
    },
  );

  if (preparation.isLoading) {
    return <Skeleton className="h-64 w-full rounded-xl" />;
  }
  if (preparation.isError || !preparation.data) {
    return (
      <ErrorState
        message={mapGraphqlError(preparation.error)}
        onRetry={() => preparation.refetch()}
      />
    );
  }

  const preview = preparation.data.prepareResults;
  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold">Publication readiness</h3>
            <p className="text-sm text-muted-foreground">
              Round {preview.roundId} · rubric {preview.rubricId}
            </p>
          </div>
          <span
            className={`rounded-full border px-3 py-1 text-xs font-medium ${
              preview.ready
                ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                : "border-amber-500/40 text-amber-700 dark:text-amber-300"
            }`}
          >
            {preview.ready ? "Ready to publish" : "Blocked"}
          </span>
        </div>

        {preview.issues.length > 0 ? (
          <div role="alert" className="rounded-lg border border-amber-500/30 p-3">
            <h4 className="text-sm font-semibold">Resolve before publishing</h4>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {preview.issues.map((issue, index) => (
                <li key={`${issue.code}-${issue.assignmentId ?? issue.submissionId ?? index}`}>
                  {issue.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Entries included</dt>
            <dd className="text-lg font-semibold tabular-nums">
              {preview.entries.filter((entry) => !entry.disqualified).length}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Disqualified</dt>
            <dd className="text-lg font-semibold tabular-nums">
              {preview.entries.filter((entry) => entry.disqualified).length}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Readiness issues</dt>
            <dd className="text-lg font-semibold tabular-nums">
              {preview.issues.length}
            </dd>
          </div>
        </dl>
        <div className="rounded-lg border p-3 text-sm">
          <h4 className="font-medium">Aggregation and tie-break policy</h4>
          <p className="mt-1 text-muted-foreground">
            {describeSnapshot(preview.policy)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Rubric snapshot: {describeSnapshot(preview.rubricSnapshot)}
          </p>
        </div>

        <PublishResultsButton
          orgId={orgId}
          challengeId={challengeId}
          disabled={!preview.ready}
          entryCount={preview.entries.length}
        />
      </section>

      <section className="space-y-3" aria-labelledby="result-preview">
        <h3 id="result-preview" className="font-semibold">
          Deterministic preview
        </h3>
        {preview.entries.length === 0 ? (
          <EmptyState
            title="No result entries"
            description="The preparation query has no eligible submissions to aggregate."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Submission</th>
                  <th className="px-4 py-3">Aggregate score</th>
                  <th className="px-4 py-3">Judges</th>
                  <th className="px-4 py-3">Included</th>
                </tr>
              </thead>
              <tbody>
                {preview.entries.map((entry) => (
                  <tr key={entry.submissionId} className="border-b last:border-0">
                    <td className="px-4 py-3 tabular-nums">{entry.rank}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {entry.submissionId}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {entry.aggregateScore.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {entry.judgeCount}
                    </td>
                    <td className="px-4 py-3">
                      {entry.disqualified ? "No — disqualified" : "Yes"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="result-history">
        <h3 id="result-history" className="font-semibold">
          Immutable publication history
        </h3>
        {versions.isLoading ? (
          <Skeleton className="h-20 w-full rounded-xl" />
        ) : (versions.data?.resultSnapshotVersions.length ?? 0) === 0 ? (
          <p className="text-sm text-muted-foreground">
            No result snapshot has been published.
          </p>
        ) : (
          <ol className="divide-y rounded-xl border bg-card">
            {versions.data!.resultSnapshotVersions.map((version) => (
              <li
                key={version.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <div>
                  <span>
                    Version {version.versionNumber} · {version.status}
                  </span>
                  <span className="ml-2 text-muted-foreground">
                    {version.publishedAt
                      ? new Date(version.publishedAt).toLocaleString()
                      : new Date(version.generatedAt).toLocaleString()}
                  </span>
                </div>
                <button
                  type="button"
                  className="text-sm font-medium underline underline-offset-4"
                  onClick={() =>
                    setSelectedSnapshotId((current) =>
                      current === version.id ? null : version.id,
                    )
                  }
                >
                  {selectedSnapshotId === version.id ? "Hide detail" : "View detail"}
                </button>
              </li>
            ))}
          </ol>
        )}
        {selectedSnapshotId ? (
          <div className="rounded-xl border p-4">
            {selectedSnapshot.isLoading ? (
              <p className="text-sm" role="status">
                Loading snapshot detail…
              </p>
            ) : selectedSnapshot.isError ? (
              <p className="text-sm text-destructive" role="alert">
                {mapGraphqlError(selectedSnapshot.error)}
              </p>
            ) : selectedSnapshot.data?.resultSnapshot ? (
              <>
                <p className="text-sm font-medium">
                  Version{" "}
                  {selectedSnapshot.data.resultSnapshot.versionNumber} contains{" "}
                  {selectedSnapshot.data.resultSnapshot.entries.length} immutable
                  entries.
                </p>
                {selectedSnapshot.data.resultSnapshot.reason ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    Reason: {selectedSnapshot.data.resultSnapshot.reason}
                  </p>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Snapshot detail is unavailable.
              </p>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}

function describeSnapshot(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return "Backend snapshot recorded";
  }
  const parts = Object.entries(value)
    .filter(
      (entry): entry is [string, string | number | boolean] =>
        ["string", "number", "boolean"].includes(typeof entry[1]),
    )
    .slice(0, 8)
    .map(([key, item]) => `${humanize(key)}: ${String(item)}`);
  return parts.length > 0 ? parts.join(" · ") : "Backend snapshot recorded";
}

function humanize(value: string) {
  return value.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ");
}
