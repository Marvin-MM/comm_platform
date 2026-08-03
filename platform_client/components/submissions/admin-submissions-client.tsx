"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { IntentUploadGallery } from "@/components/media/intent-upload-gallery";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useSubmissionsForChallengeQuery,
  useReopenSubmissionMutation,
  useUpdateSubmissionMutation,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { SubmissionReceiptPanel } from "./submission-receipt-panel";

export function AdminSubmissionsClient({
  orgId,
  challengeId,
}: {
  orgId: string;
  challengeId: string;
}) {
  const qc = useQueryClient();
  const [overrideId, setOverrideId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftSummary, setDraftSummary] = useState("");
  const [reopenId, setReopenId] = useState<string | null>(null);
  const [reopenReason, setReopenReason] = useState("");

  const query = useSubmissionsForChallengeQuery(
    { orgId, challengeId, first: 100 },
    { queryKey: queryKeys.submissions(orgId, challengeId) },
  );

  const update = useUpdateSubmissionMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: queryKeys.submissions(orgId, challengeId),
      });
      setOverrideId(null);
      toast.success("Submission updated (admin override audited)");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });
  const reopen = useReopenSubmissionMutation({
    onSuccess: async () => {
      setReopenId(null);
      setReopenReason("");
      await qc.invalidateQueries({
        queryKey: queryKeys.submissions(orgId, challengeId),
      });
      toast.success("Submission reopened with an audited reason");
    },
    onError: (error: unknown) =>
      toast.error(mapGraphqlError(error)),
  });

  if (query.isLoading) return <ListSkeleton />;
  if (query.isError) {
    return <ErrorState message={mapGraphqlError(query.error)} />;
  }

  const rows =
    query.data?.submissionsForChallenge.edges.map((e) => e.node) ?? [];

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No submissions"
        description="Team submissions will appear here."
      />
    );
  }

  return (
    <>
      <ul className="space-y-4">
        {rows.map((s) => (
          <li key={s.id} className="rounded-xl border bg-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{s.title}</p>
              <span className="text-xs text-muted-foreground">
                {s.locked ? "Locked" : "Editable"}
                {s.track ? ` · ${s.track.name}` : ""}
              </span>
            </div>
            <p className="font-mono text-xs text-muted-foreground">
              {s.id} · team {s.teamId}
            </p>
            {s.summary ? (
              <p className="text-sm text-muted-foreground">{s.summary}</p>
            ) : null}
            {s.repoUrl ? (
              <a
                href={s.repoUrl}
                className="text-sm underline-offset-4 hover:underline"
                target="_blank"
                rel="noreferrer"
              >
                Repository
              </a>
            ) : null}
            <IntentUploadGallery
              orgId={orgId}
              submissionId={s.id}
              readOnly
            />
            {s.currentRevisionNumber > 0 ? (
              <SubmissionReceiptPanel
                orgId={orgId}
                submissionId={s.id}
                revisionNumber={s.currentRevisionNumber}
              />
            ) : null}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setOverrideId(s.id);
                setDraftTitle(s.title);
                setDraftSummary(s.summary ?? "");
              }}
            >
              Admin override edit…
            </Button>
            {s.locked ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setReopenId(s.id)}
              >
                Reopen submission…
              </Button>
            ) : null}
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={reopenId !== null}
        onOpenChange={(open) => !open && setReopenId(null)}
        title="Reopen this finalized submission?"
        description="This audited override allows participants to edit again and may lead to a new immutable final revision."
        confirmLabel="Reopen submission"
        loading={reopen.isPending}
        onConfirm={() => {
          if (!reopenId || !reopenReason.trim()) {
            toast.error("A reopen reason is required");
            return;
          }
          reopen.mutate({
            orgId,
            submissionId: reopenId,
            reason: reopenReason.trim(),
          });
        }}
      />
      {reopenId ? (
        <div className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-lg rounded-xl border bg-background p-4 shadow-lg sm:inset-x-auto">
          <Label htmlFor="reopenReason">Reopen reason</Label>
          <Textarea
            id="reopenReason"
            className="mt-2"
            value={reopenReason}
            onChange={(event) => setReopenReason(event.target.value)}
            required
          />
        </div>
      ) : null}

      <ConfirmDialog
        open={overrideId !== null}
        onOpenChange={(o) => !o && setOverrideId(null)}
        title="Admin override edit?"
        description="This bypasses normal member edit rules and is always audited as SUBMISSION_ADMIN_OVERRIDE_EDIT."
        confirmLabel="Save override"
        loading={update.isPending}
        onConfirm={() => {
          if (!overrideId) return;
          update.mutate({
            orgId,
            submissionId: overrideId,
            title: draftTitle,
            summary: draftSummary || null,
            adminOverride: true,
          });
        }}
      />

      {overrideId ? (
        <div className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-lg space-y-2 rounded-xl border bg-background p-4 shadow-lg sm:inset-x-auto">
          <p className="text-sm font-medium">Override fields</p>
          <div className="space-y-1">
            <Label htmlFor="ovTitle">Title</Label>
            <Input
              id="ovTitle"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ovSummary">Summary</Label>
            <Textarea
              id="ovSummary"
              rows={3}
              value={draftSummary}
              onChange={(e) => setDraftSummary(e.target.value)}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
