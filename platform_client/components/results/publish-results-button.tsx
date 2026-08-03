"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { mapGraphqlError } from "@/lib/backend/errors";
import { usePublishResultSnapshotMutation } from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/backend/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

export function PublishResultsButton({
  orgId,
  challengeId,
  disabled = false,
  entryCount,
}: {
  orgId: string;
  challengeId: string;
  disabled?: boolean;
  entryCount?: number;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const qc = useQueryClient();
  const mut = usePublishResultSnapshotMutation({
    onSuccess: async (data) => {
      await qc.invalidateQueries({
        queryKey: queryKeys.challengeResults(orgId, challengeId),
      });
      await qc.invalidateQueries({
        queryKey: queryKeys.challengeLeaderboard(orgId, challengeId),
      });
      await qc.invalidateQueries({
        queryKey: queryKeys.resultPreparation(orgId, challengeId),
      });
      await qc.invalidateQueries({
        queryKey: queryKeys.resultSnapshotVersions(orgId, challengeId),
      });
      setOpen(false);
      toast.success(
        `Published result snapshot v${data.publishResultSnapshot.versionNumber}`,
      );
    },
    onError: (err: unknown) => toast.error(mapGraphqlError(err)),
  });

  return (
    <>
      <Button disabled={disabled} onClick={() => setOpen(true)}>
        Publish official results
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Publish immutable result snapshot?"
        description={`This creates a new official ResultSnapshot containing ${entryCount ?? "the prepared"} entries. Previous snapshots are superseded, not overwritten. The action is audited and public visibility follows challenge policy.`}
        confirmLabel="Publish results"
        loading={mut.isPending}
        onConfirm={() =>
          mut.mutate({
            orgId,
            challengeId,
            reason: reason || null,
          })
        }
      />
      {open ? (
        <div className="mt-2">
          <label className="text-sm" htmlFor="publish-reason">
            Reason (optional)
          </label>
          <input
            id="publish-reason"
            className="mt-1 flex h-9 w-full rounded-md border bg-transparent px-3 text-sm"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      ) : null}
    </>
  );
}
