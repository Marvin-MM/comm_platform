"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Bookmark, BookmarkCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { mapGraphqlErrorDetailed } from "@/lib/backend/errors";
import {
  useSaveChallengeMutation,
  useUnsaveChallengeMutation,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";

/**
 * Save a challenge to watch it (§15.2).
 *
 * Optimistic, and one of the few places where that is honest (§29.3): the action is
 * reversible in one click, there is no conflict to lose, and a briefly-wrong bookmark icon
 * harms nobody. The local state is still rolled back on failure, because the outcome the user
 * must never get is a save that appears to work and silently did not.
 *
 * Only rendered for a signed-in visitor — saving requires an account, and an anonymous
 * bookmark that vanishes on the next device is worse than no bookmark.
 */
export function SaveChallengeButton({
  challengeId,
  initiallySaved = false,
}: {
  challengeId: string;
  initiallySaved?: boolean;
}) {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(initiallySaved);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["savedChallenges"] });

  const onError = (error: unknown, previous: boolean) => {
    setSaved(previous);
    toast.error(mapGraphqlErrorDetailed(error).message);
  };

  const save = useSaveChallengeMutation({
    onSuccess: () => void invalidate(),
    onError: (error: unknown) => onError(error, false),
  });

  const unsave = useUnsaveChallengeMutation({
    onSuccess: () => void invalidate(),
    onError: (error: unknown) => onError(error, true),
  });

  const pending = save.isPending || unsave.isPending;

  return (
    <Button
      variant={saved ? "secondary" : "outline"}
      size="sm"
      className="gap-1.5"
      disabled={pending}
      // The state is in the accessible name, not only in the icon — a screen reader must be
      // able to tell saved from unsaved without seeing the glyph.
      aria-pressed={saved}
      aria-label={saved ? "Saved — select to remove" : "Save this challenge"}
      onClick={() => {
        const next = !saved;
        setSaved(next);
        if (next) save.mutate({ challengeId });
        else unsave.mutate({ challengeId });
      }}
    >
      {saved ? (
        <BookmarkCheck className="size-3.5" aria-hidden="true" />
      ) : (
        <Bookmark className="size-3.5" aria-hidden="true" />
      )}
      {saved ? "Saved" : "Save"}
    </Button>
  );
}
