"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { mapGraphqlError } from "@/lib/backend/errors";
import { queryKeys } from "@/lib/backend/query-keys";
import {
  useChallengeScorecardsQuery,
  useReopenScorecardMutation,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

export function ScorecardAdmin({
  orgId,
  challengeId,
}: {
  orgId: string;
  challengeId: string;
}) {
  const qc = useQueryClient();
  const [selected, setSelected] = useState<{
    id: string;
    version: number;
  } | null>(null);
  const [reason, setReason] = useState("");
  const query = useChallengeScorecardsQuery(
    { orgId, challengeId, submissionId: null },
    {
      queryKey: queryKeys.challengeScorecards(orgId, challengeId),
    },
  );
  const reopen = useReopenScorecardMutation({
    onSuccess: async () => {
      setSelected(null);
      setReason("");
      await Promise.all([
        qc.invalidateQueries({
          queryKey: queryKeys.challengeScorecards(orgId, challengeId),
        }),
        qc.invalidateQueries({
          queryKey: queryKeys.resultPreparation(orgId, challengeId),
        }),
      ]);
      toast.success("Scorecard reopened with an audit record");
    },
    onError: (error: unknown) => toast.error(mapGraphqlError(error)),
  });

  if (query.isLoading) return <Skeleton className="h-40 w-full rounded-xl" />;
  if (query.isError) {
    return (
      <ErrorState
        message={mapGraphqlError(query.error)}
        onRetry={() => query.refetch()}
      />
    );
  }
  const scorecards = query.data?.challengeScorecards ?? [];

  return (
    <section className="space-y-3" aria-labelledby="scorecard-review">
      <h3 id="scorecard-review" className="font-semibold">
        Scorecard review
      </h3>
      {scorecards.length === 0 ? (
        <EmptyState
          title="No scorecards yet"
          description="Judge drafts and finalized scorecards appear here after scoring begins."
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {scorecards.map((scorecard) => (
            <li key={scorecard.id} className="rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">
                    Submission {scorecard.submissionId}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Judge {scorecard.judgeUserId} · version {scorecard.version}
                  </p>
                </div>
                <span className="rounded-full border px-2 py-0.5 text-xs">
                  {scorecard.status}
                </span>
              </div>
              <p className="mt-3 text-sm">
                {scorecard.criterionScores.length} criterion score
                {scorecard.criterionScores.length === 1 ? "" : "s"}
              </p>
              {scorecard.overallComment ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  {scorecard.overallComment}
                </p>
              ) : null}
              {scorecard.status === "SUBMITTED" ? (
                <Button
                  className="mt-3"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setSelected({
                      id: scorecard.id,
                      version: scorecard.version,
                    })
                  }
                >
                  Reopen scorecard…
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {selected ? (
        <div className="rounded-lg border border-amber-500/30 p-4">
          <Label htmlFor="scorecard-reopen-reason">
            Required reason for reopening
          </Label>
          <Input
            id="scorecard-reopen-reason"
            className="mt-2"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            required
          />
        </div>
      ) : null}
      <ConfirmDialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
            setReason("");
          }
        }}
        title="Reopen finalized scorecard?"
        description="The judge will be able to change scores again. The prior finalized version remains in audit history and result readiness may become blocked."
        confirmLabel="Reopen scorecard"
        loading={reopen.isPending}
        onConfirm={() => {
          if (!selected || !reason.trim()) {
            toast.error("Enter the audit reason before reopening");
            return;
          }
          reopen.mutate({
            orgId,
            scorecardId: selected.id,
            expectedVersion: selected.version,
            reason: reason.trim(),
          });
        }}
      />
    </section>
  );
}
