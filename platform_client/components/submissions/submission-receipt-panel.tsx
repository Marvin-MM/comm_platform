"use client";

import { Button } from "@/components/ui/button";
import { mapGraphqlError } from "@/lib/backend/errors";
import { queryKeys } from "@/lib/backend/query-keys";
import { useSubmissionReceiptQuery } from "@/lib/graphql/generated/hooks";
import { useState } from "react";

export function SubmissionReceiptPanel({
  orgId,
  submissionId,
  revisionNumber,
}: {
  orgId: string;
  submissionId: string;
  revisionNumber: number;
}) {
  const [open, setOpen] = useState(false);
  const query = useSubmissionReceiptQuery(
    { orgId, submissionId, revisionNumber },
    {
      queryKey: queryKeys.submissionReceipt(
        orgId,
        submissionId,
        revisionNumber,
      ),
      enabled: open,
      staleTime: Infinity,
    },
  );
  const receipt = query.data?.submissionReceipt;

  return (
    <div className="space-y-2">
      <Button size="sm" variant="outline" onClick={() => setOpen(!open)}>
        {open ? "Hide immutable receipt" : "View immutable receipt"}
      </Button>
      {open ? (
        query.isLoading ? (
          <p className="text-sm" role="status">
            Loading immutable receipt…
          </p>
        ) : query.isError ? (
          <p className="text-sm text-destructive" role="alert">
            {mapGraphqlError(query.error)}
          </p>
        ) : !receipt ? (
          <p className="text-sm text-muted-foreground">
            No receipt exists for this revision.
          </p>
        ) : (
          <dl className="grid gap-2 rounded-lg border bg-muted/20 p-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Revision</dt>
              <dd>
                {receipt.revisionNumber} · {receipt.status}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Submitted</dt>
              <dd>{new Date(receipt.submittedAt).toLocaleString()}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Receipt ID</dt>
              <dd className="break-all font-mono">{receipt.revisionId}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Submitted by</dt>
              <dd className="break-all font-mono">
                {receipt.submittedByUserId}
              </dd>
            </div>
          </dl>
        )
      ) : null}
    </div>
  );
}
