"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useAllSupportTicketsQuery,
  useUpdateSupportTicketStatusMutation,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

const STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;

export function SuperadminTickets() {
  const qc = useQueryClient();
  const [after, setAfter] = useState<string | null>(null);
  const tickets = useAllSupportTicketsQuery(
    { after, first: 30 },
    { queryKey: queryKeys.allSupportTickets(after) },
  );

  const update = useUpdateSupportTicketStatusMutation({
    onSuccess: async () => {
      // Must be the same key the query registered under. A literal ["allSupportTickets"]
      // matched nothing, so the list silently kept showing stale statuses behind a
      // success toast.
      await qc.invalidateQueries({ queryKey: queryKeys.allSupportTickets(after) });
      toast.success("Ticket updated");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  if (tickets.isLoading) return <ListSkeleton />;
  if (tickets.isError) {
    return <ErrorState message={mapGraphqlError(tickets.error)} />;
  }

  const edges = tickets.data?.allSupportTickets.edges ?? [];
  const pageInfo = tickets.data?.allSupportTickets.pageInfo;

  if (edges.length === 0) {
    return (
      <EmptyState
        title="No tickets"
        description="User support tickets will appear in this queue."
      />
    );
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-4">
        {edges.map(({ node }) => (
          <li key={node.id} className="rounded-xl border bg-card p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium">{node.title}</p>
              <StatusBadge status={node.status} />
              <span className="text-xs text-muted-foreground">{node.type}</span>
            </div>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
              {node.description}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              user {node.userId} · {new Date(node.createdAt).toLocaleString()}
            </p>
            <form
              className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] items-end"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                update.mutate({
                  ticketId: node.id,
                  status: String(fd.get("status") ?? node.status),
                  internalNotes:
                    String(fd.get("internalNotes") ?? "") || null,
                });
              }}
            >
              <div className="space-y-1">
                <Label>Status</Label>
                <select
                  name="status"
                  defaultValue={node.status}
                  className="flex h-9 w-full rounded-md border bg-transparent px-3 text-sm"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                  {/* Allow current status even if not in list */}
                  {!STATUSES.includes(node.status as (typeof STATUSES)[number]) ? (
                    <option value={node.status}>{node.status}</option>
                  ) : null}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Internal notes</Label>
                <Input
                  name="internalNotes"
                  defaultValue={node.internalNotes ?? ""}
                />
              </div>
              <Button type="submit" size="sm" disabled={update.isPending}>
                Update
              </Button>
            </form>
          </li>
        ))}
      </ul>
      {pageInfo?.hasNextPage ? (
        <Button
          variant="outline"
          onClick={() => setAfter(pageInfo.endCursor ?? null)}
        >
          Load more
        </Button>
      ) : null}
    </div>
  );
}
