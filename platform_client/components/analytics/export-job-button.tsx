"use client";

import { Button } from "@/components/ui/button";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useExportJobStatusQuery,
  useExportPostEventDataMutation,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useState } from "react";
import { toast } from "sonner";

/**
 * Async export: queues a job and polls status (QUEUED → PROCESSING → COMPLETED/FAILED).
 * CSV is emailed by the worker — never long-running in GraphQL.
 */
export function ExportJobButton({
  orgId,
  challengeId,
}: {
  orgId: string;
  challengeId?: string | null;
}) {
  const [exportId, setExportId] = useState<string | null>(null);

  const status = useExportJobStatusQuery(
    { exportId: exportId! },
    {
      enabled: Boolean(exportId),
      queryKey: exportId
        ? queryKeys.exportJob(exportId)
        : ["exportJob", "none"],
      refetchInterval: (q) => {
        const s = q.state.data?.exportJobStatus?.status;
        if (!s) return 2000;
        if (s === "COMPLETED" || s === "FAILED") return false;
        return 2000;
      },
    },
  );

  const exportMut = useExportPostEventDataMutation({
    onSuccess: (data) => {
      setExportId(data.exportPostEventData.exportId);
      toast.success(
        `Export ${data.exportPostEventData.status} — check email when complete`,
      );
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const job = status.data?.exportJobStatus;

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={exportMut.isPending}
        onClick={() =>
          exportMut.mutate({
            orgId,
            challengeId: challengeId || null,
          })
        }
      >
        {exportMut.isPending ? "Queueing…" : "Export post-event data"}
      </Button>
      {exportId ? (
        <p className="text-xs text-muted-foreground" role="status">
          Job {exportId.slice(0, 8)}… · status{" "}
          <strong>{job?.status ?? "…"}</strong>
          {job?.errorMessage ? ` — ${job.errorMessage}` : ""}
        </p>
      ) : null}
    </div>
  );
}
