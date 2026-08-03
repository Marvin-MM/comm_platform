"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useMySupportTicketsQuery,
  useSubmitSupportTicketMutation,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { supportTicketSchema } from "@/lib/validation/domain";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export function SupportClient() {
  const qc = useQueryClient();
  const tickets = useMySupportTicketsQuery(
    { first: 50 },
    { queryKey: queryKeys.mySupportTickets() },
  );

  const submit = useSubmitSupportTicketMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: queryKeys.mySupportTickets(),
      });
      toast.success("Ticket submitted");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form
        className="space-y-4 rounded-xl border bg-card p-6"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const values = {
            type: String(fd.get("type") ?? "general"),
            title: String(fd.get("title") ?? ""),
            description: String(fd.get("description") ?? ""),
          };
          const parsed = supportTicketSchema.safeParse(values);
          if (!parsed.success) {
            toast.error(parsed.error.issues[0]?.message ?? "Invalid");
            return;
          }
          submit.mutate(parsed.data);
          e.currentTarget.reset();
        }}
      >
        <h2 className="font-semibold">New ticket</h2>
        <div className="space-y-2">
          <Label htmlFor="type">Type</Label>
          <select
            id="type"
            name="type"
            className="flex h-9 w-full rounded-md border bg-transparent px-3 text-sm"
            defaultValue="general"
          >
            <option value="general">General</option>
            <option value="bug">Bug</option>
            <option value="access">Access</option>
            <option value="billing">Billing</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input id="title" name="title" required minLength={3} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" rows={5} required minLength={10} />
        </div>
        <Button type="submit" disabled={submit.isPending}>
          Submit ticket
        </Button>
      </form>

      <section>
        <h2 className="font-semibold">Your tickets</h2>
        {tickets.isLoading ? (
          <ListSkeleton className="mt-4" rows={3} />
        ) : tickets.isError ? (
          <ErrorState
            className="mt-4"
            message={mapGraphqlError(tickets.error)}
            onRetry={() => tickets.refetch()}
          />
        ) : (tickets.data?.mySupportTickets.edges.length ?? 0) === 0 ? (
          <EmptyState
            className="mt-4"
            title="No tickets yet"
            description="Submit a request if you need help."
          />
        ) : (
          <ul className="mt-4 space-y-2">
            {tickets.data!.mySupportTickets.edges.map(({ node }) => (
              <li key={node.id} className="rounded-lg border bg-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-sm">{node.title}</p>
                  <StatusBadge status={node.status} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {node.type} · {new Date(node.createdAt).toLocaleString()}
                </p>
                <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">
                  {node.description}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
