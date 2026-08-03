"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useMatchmakingPostsQuery,
  usePostMatchmakingListingMutation,
  useWithdrawMatchmakingListingMutation,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

export function MatchmakingBoard({
  orgId,
  challengeId,
}: {
  orgId: string;
  challengeId: string;
}) {
  const qc = useQueryClient();
  const [kind, setKind] = useState<"SOLO" | "TEAM">("SOLO");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [skills, setSkills] = useState("");
  const [openRoles, setOpenRoles] = useState("");
  const [teamId, setTeamId] = useState("");

  const posts = useMatchmakingPostsQuery(
    { orgId, challengeId, first: 50, activeOnly: true },
    { queryKey: queryKeys.matchmaking(orgId, challengeId) },
  );

  const post = usePostMatchmakingListingMutation({
    onMutate: async () => {
      await qc.cancelQueries({
        queryKey: queryKeys.matchmaking(orgId, challengeId),
      });
    },
    onSuccess: async () => {
      setTitle("");
      setBody("");
      setSkills("");
      setOpenRoles("");
      await qc.invalidateQueries({
        queryKey: queryKeys.matchmaking(orgId, challengeId),
      });
      toast.success("Listing posted");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const withdraw = useWithdrawMatchmakingListingMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: queryKeys.matchmaking(orgId, challengeId),
      });
      toast.success("Listing withdrawn");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  if (posts.isLoading) return <ListSkeleton />;
  if (posts.isError) {
    return <ErrorState message={mapGraphqlError(posts.error)} />;
  }

  const rows = posts.data?.matchmakingPosts.edges.map((e) => e.node) ?? [];

  return (
    <div className="space-y-6">
      <form
        className="space-y-3 rounded-xl border bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault();
          post.mutate({
            orgId,
            challengeId,
            kind,
            title,
            body,
            skills: skills
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
            openRoles: openRoles
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
            teamId: kind === "TEAM" && teamId ? teamId : null,
          });
        }}
      >
        <h3 className="font-semibold">Post a listing</h3>
        <div className="space-y-1.5">
          <Label>Kind</Label>
          <select
            className="flex h-9 w-full rounded-md border bg-transparent px-3 text-sm"
            value={kind}
            onChange={(e) => setKind(e.target.value as "SOLO" | "TEAM")}
          >
            <option value="SOLO">Looking for a team (solo)</option>
            <option value="TEAM">Team recruiting</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mmTitle">Title</Label>
          <Input
            id="mmTitle"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            minLength={2}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mmBody">Body</Label>
          <Textarea
            id="mmBody"
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mmSkills">Skills (comma-separated)</Label>
          <Input
            id="mmSkills"
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
          />
        </div>
        {kind === "TEAM" ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="mmRoles">Open roles</Label>
              <Input
                id="mmRoles"
                value={openRoles}
                onChange={(e) => setOpenRoles(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mmTeam">Team ID (optional)</Label>
              <Input
                id="mmTeam"
                className="font-mono text-xs"
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
              />
            </div>
          </>
        ) : null}
        <Button type="submit" disabled={post.isPending}>
          Post listing
        </Button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          title="No active listings"
          description="Post if you are looking for teammates or recruiting."
        />
      ) : (
        <ul className="space-y-3">
          {rows.map((p) => (
            <li key={p.id} className="rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{p.kind}</Badge>
                <h4 className="font-medium">{p.title}</h4>
              </div>
              <p className="mt-2 text-sm text-muted-foreground whitespace-pre-wrap">
                {p.body}
              </p>
              {p.skills.length > 0 ? (
                <p className="mt-2 text-xs">Skills: {p.skills.join(", ")}</p>
              ) : null}
              {p.openRoles.length > 0 ? (
                <p className="text-xs">Roles: {p.openRoles.join(", ")}</p>
              ) : null}
              <div className="mt-3">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={withdraw.isPending}
                  onClick={() =>
                    withdraw.mutate({ orgId, postId: p.id })
                  }
                >
                  Withdraw
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
