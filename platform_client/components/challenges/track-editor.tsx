"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useChallengeTracksQuery,
  useCreateChallengeTrackMutation,
  useDeleteChallengeTrackMutation,
  useUpdateChallengeTrackMutation,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

export function TrackEditor({
  orgId,
  challengeId,
  editable,
}: {
  orgId: string;
  challengeId: string;
  /** Tracks editable only in DRAFT / PUBLISHED per backend */
  editable: boolean;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const tracks = useChallengeTracksQuery(
    { orgId, challengeId },
    { queryKey: queryKeys.challengeTracks(orgId, challengeId) },
  );

  const invalidate = () =>
    qc.invalidateQueries({
      queryKey: queryKeys.challengeTracks(orgId, challengeId),
    });

  const create = useCreateChallengeTrackMutation({
    onSuccess: async () => {
      setName("");
      setDescription("");
      await invalidate();
      toast.success("Track created");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const update = useUpdateChallengeTrackMutation({
    onSuccess: async () => {
      await invalidate();
      toast.success("Track updated");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const del = useDeleteChallengeTrackMutation({
    onSuccess: async () => {
      setDeleteId(null);
      await invalidate();
      toast.success("Track deleted");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  if (tracks.isLoading) return <ListSkeleton rows={3} />;
  if (tracks.isError) {
    return <ErrorState message={mapGraphqlError(tracks.error)} />;
  }

  const rows = tracks.data?.challengeTracks ?? [];

  return (
    <div className="space-y-6">
      {!editable ? (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm">
          Tracks can only be edited while the challenge is DRAFT or PUBLISHED.
        </p>
      ) : (
        <form
          className="space-y-3 rounded-xl border bg-card p-4"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate({
              orgId,
              challengeId,
              name,
              description: description || null,
            });
          }}
        >
          <h3 className="font-semibold">Add track</h3>
          <div className="space-y-1.5">
            <Label htmlFor="trackName">Name</Label>
            <Input
              id="trackName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={1}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="trackDesc">Description</Label>
            <Textarea
              id="trackDesc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={create.isPending}>
            Create track
          </Button>
        </form>
      )}

      {rows.length === 0 ? (
        <EmptyState
          title="No tracks"
          description="Optional challenge tracks for themed submissions."
        />
      ) : (
        <ul className="space-y-3">
          {rows.map((t) => (
            <li key={t.id} className="rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{t.name}</p>
                  {t.description ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t.description}
                    </p>
                  ) : null}
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    {t.id}
                  </p>
                </div>
                {editable ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const next = window.prompt("New track name", t.name);
                        if (!next?.trim()) return;
                        update.mutate({
                          orgId,
                          trackId: t.id,
                          name: next.trim(),
                        });
                      }}
                    >
                      Rename
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setDeleteId(t.id)}
                    >
                      Delete
                    </Button>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={deleteId !== null}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete track?"
        description="Submissions may lose track association."
        confirmLabel="Delete"
        variant="destructive"
        loading={del.isPending}
        onConfirm={() => {
          if (deleteId) del.mutate({ orgId, trackId: deleteId });
        }}
      />
    </div>
  );
}
