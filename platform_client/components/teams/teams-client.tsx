"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useCreateTeamMutation,
  useRequestToJoinTeamMutation,
  useTeamsForChallengeQuery,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

export function TeamsClient({
  orgId,
  challengeId,
}: {
  orgId: string;
  challengeId: string;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [joinTeamId, setJoinTeamId] = useState("");
  const [joinMessage, setJoinMessage] = useState("");

  const teamsQuery = useTeamsForChallengeQuery(
    { orgId, challengeId, first: 50 },
    {
      queryKey: queryKeys.teams(orgId, challengeId),
    },
  );

  const createTeam = useCreateTeamMutation({
    onSuccess: async (data) => {
      setName("");
      await qc.invalidateQueries({
        queryKey: queryKeys.teams(orgId, challengeId),
      });
      toast.success(`Team “${data.createTeam.team.name}” created`);
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const requestToJoin = useRequestToJoinTeamMutation({
    onSuccess: async (data) => {
      await qc.invalidateQueries({
        queryKey: queryKeys.teams(orgId, challengeId),
      });
      setJoinMessage("");
      toast.success(
        data.requestToJoinTeam.alreadyPending
          ? "Your existing join request is still pending"
          : "Join request sent to the team",
      );
    },
    onError: (err: unknown) => toast.error(mapGraphqlError(err)),
  });

  if (teamsQuery.isLoading) return <ListSkeleton rows={4} />;
  if (teamsQuery.isError) {
    return (
      <ErrorState
        message={mapGraphqlError(teamsQuery.error)}
        onRetry={() => teamsQuery.refetch()}
      />
    );
  }

  const teams =
    teamsQuery.data?.teamsForChallenge.edges.map((e) => e.node) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Dialog>
          <DialogTrigger asChild>
            <Button>Create team</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a team</DialogTitle>
            </DialogHeader>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                createTeam.mutate({ orgId, challengeId, name });
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="teamName">Team name</Label>
                <Input
                  id="teamName"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  required
                />
              </div>
              <Button type="submit" disabled={createTeam.isPending}>
                Create
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">Request to join</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Request to join a team</DialogTitle>
            </DialogHeader>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                requestToJoin.mutate({
                  orgId,
                  teamId: joinTeamId,
                  message: joinMessage || null,
                });
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="teamId">Team ID</Label>
                <Input
                  id="teamId"
                  value={joinTeamId}
                  onChange={(e) => setJoinTeamId(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="joinMessage">Message to the team</Label>
                <Input
                  id="joinMessage"
                  value={joinMessage}
                  onChange={(e) => setJoinMessage(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={requestToJoin.isPending}>
                Send request
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {teams.length === 0 ? (
        <EmptyState
          title="No teams yet"
          description="Create the first team for this challenge."
        />
      ) : (
        <ul className="space-y-3">
          {teams.map((t) => (
            <li
              key={t.id}
              className="flex flex-col gap-2 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium">{t.name}</p>
                <p className="text-xs text-muted-foreground">
                  Max {t.maxMembers} members · id {t.id.slice(0, 8)}…
                </p>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link
                  href={`/app/orgs/${orgId}/challenges/${challengeId}/teams/${t.id}`}
                >
                  Details
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
