"use client";

import Link from "next/link";
import { toast } from "sonner";
import { BookmarkX } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { StatusBadge } from "@/components/shared/status-badge";
import { Surface } from "@/components/design-system/layout";
import { Button } from "@/components/ui/button";
import { queryKeys } from "@/lib/backend/query-keys";
import { mapGraphqlError } from "@/lib/backend/errors";
import { formatDeadline } from "@/lib/dates/format";
import {
  useSavedChallengesQuery,
  useUnsaveChallengeMutation,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";

/**
 * Saved challenges (§15.2).
 *
 * Unsaving is one of the few genuinely safe optimistic candidates in the product (§29.3): it
 * is reversible in one click, carries no conflict risk, and a temporarily-wrong list harms
 * nobody. Even so the rollback is explicit, because the failure the user must not experience
 * is an item vanishing and staying vanished.
 */
export function SavedChallenges() {
  const queryClient = useQueryClient();
  const key = queryKeys.savedChallenges(null);

  const saved = useSavedChallengesQuery({ first: 24 }, { queryKey: key });

  const unsave = useUnsaveChallengeMutation({
    onMutate: async ({ challengeId }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData(key);
      queryClient.setQueryData(key, (current: unknown) => {
        const data = current as typeof saved.data;
        if (!data) return current;
        return {
          ...data,
          savedChallenges: data.savedChallenges.filter(
            (item) => item.challengeId !== challengeId,
          ),
        };
      });
      return { previous };
    },
    onError: (error: unknown, _variables, context) => {
      // Put it back. Leaving it removed would silently lose a save the server still holds.
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      toast.error(mapGraphqlError(error));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  if (saved.isLoading) return <ListSkeleton rows={3} />;
  if (saved.isError) {
    return (
      <ErrorState
        message={mapGraphqlError(saved.error)}
        onRetry={() => void saved.refetch()}
      />
    );
  }

  const items = saved.data?.savedChallenges ?? [];

  if (items.length === 0) {
    return (
      <EmptyState
        title="Nothing saved yet"
        description="Save a challenge from the directory to keep an eye on it."
        action={
          <Link href="/challenges" className="text-supporting underline underline-offset-4">
            Browse challenges
          </Link>
        }
      />
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => {
        const challenge = item.challenge;

        // A saved challenge can stop being visible after it was saved — unpublished, or its
        // organization closed. The row stays, so the user can clear it, but it does not
        // pretend to link anywhere.
        if (!challenge) {
          return (
            <li key={item.id}>
              <Surface className="h-full space-y-2">
                <p className="text-card-title font-medium text-muted-foreground">
                  No longer available
                </p>
                <p className="text-caption text-muted-foreground">
                  This challenge is no longer public. You can remove it from your saved list.
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => unsave.mutate({ challengeId: item.challengeId })}
                >
                  <BookmarkX className="size-3.5" aria-hidden="true" />
                  Remove
                </Button>
              </Surface>
            </li>
          );
        }

        return (
          <li key={item.id}>
            <Surface elevation={1} className="flex h-full flex-col gap-2">
              <Link
                href={`/app/orgs/${challenge.orgId}/challenges/${challenge.id}`}
                className="space-y-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <p className="text-card-title font-medium">{challenge.title}</p>
                <StatusBadge
                  status={challenge.operationalPhase}
                  kind="challengePhase"
                />
              </Link>

              <p className="text-caption text-muted-foreground">
                {formatDeadline(challenge.submissionDeadline, {
                  timeZone: challenge.timezone,
                })}
              </p>

              <div className="mt-auto pt-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5"
                  disabled={unsave.isPending}
                  onClick={() => unsave.mutate({ challengeId: item.challengeId })}
                >
                  <BookmarkX className="size-3.5" aria-hidden="true" />
                  Unsave
                </Button>
              </div>
            </Surface>
          </li>
        );
      })}
    </ul>
  );
}
