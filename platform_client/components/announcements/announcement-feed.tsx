"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useAnnouncementsQuery,
  useDeleteAnnouncementMutation,
  useUpdateAnnouncementMutation,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

export function AnnouncementFeed({
  orgId,
  canManage,
}: {
  orgId: string;
  canManage?: boolean;
}) {
  const qc = useQueryClient();
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const query = useAnnouncementsQuery(
    { orgId, first: 50 },
    {
      queryKey: queryKeys.announcements(orgId),
      refetchInterval: 30_000,
      refetchOnWindowFocus: true,
    },
  );

  const update = useUpdateAnnouncementMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: queryKeys.announcements(orgId),
      });
      setEditId(null);
      toast.success("Announcement updated");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const del = useDeleteAnnouncementMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: queryKeys.announcements(orgId),
      });
      setDeleteId(null);
      toast.success("Announcement deleted");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  if (query.isLoading) return <ListSkeleton />;
  if (query.isError) {
    return <ErrorState message={mapGraphqlError(query.error)} />;
  }

  const items = query.data?.announcements.edges.map((e) => e.node) ?? [];

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground" role="status">
        {query.isFetching
          ? "Checking for announcement updates…"
          : "Updates are checked every 30 seconds; live streaming is unavailable."}
      </p>

      {items.length === 0 ? (
        <EmptyState
          title="No announcements"
          description="Admins can post organization and challenge announcements."
        />
      ) : (
        <ul className="space-y-3">
          {items.map((a) => (
            <li key={a.id} className="rounded-xl border bg-card p-5">
              {editId === a.id ? (
                <form
                  className="space-y-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    update.mutate({
                      orgId,
                      announcementId: a.id,
                      title: String(fd.get("title") ?? ""),
                      body: String(fd.get("body") ?? ""),
                    });
                  }}
                >
                  <Input name="title" defaultValue={a.title} required />
                  <Textarea name="body" rows={4} defaultValue={a.body} required />
                  <div className="flex gap-2">
                    <Button type="submit" size="sm" disabled={update.isPending}>
                      Save
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditId(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-semibold">{a.title}</h3>
                    <time className="text-xs text-muted-foreground">
                      {new Date(a.createdAt).toLocaleString()}
                    </time>
                  </div>
                  {a.author ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {a.author.displayName}
                    </p>
                  ) : null}
                  <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                    {a.body}
                  </p>
                  {canManage ? (
                    <div className="mt-3 flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditId(a.id)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setDeleteId(a.id)}
                      >
                        Delete
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={deleteId !== null}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete announcement?"
        description="This cannot be undone."
        confirmLabel="Delete"
        variant="destructive"
        loading={del.isPending}
        onConfirm={() => {
          if (deleteId) {
            del.mutate({ orgId, announcementId: deleteId });
          }
        }}
      />
    </div>
  );
}
