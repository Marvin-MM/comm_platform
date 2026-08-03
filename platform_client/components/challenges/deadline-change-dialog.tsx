"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Surface } from "@/components/design-system/layout";
import { queryKeys } from "@/lib/backend/query-keys";
import { mapGraphqlErrorDetailed } from "@/lib/backend/errors";
import { formatAbsolute } from "@/lib/dates/format";
import {
  useChallengeDeadlineChangePreviewQuery,
  usePushChallengeDeadlineMutation,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";

/**
 * The deadline-change workflow (§21.3).
 *
 * A deadline change cannot be undone in any way participants experience as undone: they have
 * already been notified and have already replanned. So this is not an inline date field with a
 * save button — it is a preview, a stated consequence, a required reason, and an explicit
 * confirmation.
 *
 * The preview is computed on the server (`challengeDeadlineChangePreview`), which means the
 * affected counts cannot be understated by a client working from stale cache, and the
 * `scheduleVersion` the organizer previewed is the one passed back as `expectedVersion` — so a
 * concurrent edit between preview and commit is refused as `VERSION_CONFLICT` rather than
 * silently overwriting someone else's change.
 */

/** Stable codes from the server, rendered as sentences the organizer can act on. */
const WARNING_TEXT: Record<string, string> = {
  DEADLINE_IN_PAST:
    "This date is in the past. Submissions would close the moment you save.",
  DEADLINE_MOVED_EARLIER:
    "You are bringing the deadline forward. Work that is legitimately in progress under the current deadline may be stranded.",
  FINALIZED_SUBMISSIONS_EXIST:
    "Some teams have already submitted. Extending reopens the field around entries that were finished on time.",
  DEADLINE_AFTER_CHALLENGE_END:
    "This is after the challenge itself ends. Fix the challenge end date first, or submissions will close after the event.",
  JUDGING_ALREADY_UNDER_WAY:
    "Judging has started. Changing the submission deadline now affects work judges are already scoring.",
};

export function DeadlineChangeDialog({
  orgId,
  challengeId,
  currentDeadline,
  timezone,
}: {
  orgId: string;
  challengeId: string;
  currentDeadline: string | null;
  timezone: string;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");

  // Only ask the server once the organizer has typed a complete date, and re-ask whenever it
  // changes — the proposed date is part of the query key, so a preview of one date is never
  // served from cache for another.
  const iso = value ? new Date(value).toISOString() : null;
  const preview = useChallengeDeadlineChangePreviewQuery(
    { orgId, challengeId, newDeadline: iso! },
    {
      queryKey: queryKeys.deadlineChangePreview(orgId, challengeId, iso ?? ""),
      enabled: open && Boolean(iso) && !Number.isNaN(new Date(value).getTime()),
    },
  );

  const push = usePushChallengeDeadlineMutation({
    onSuccess: async () => {
      setOpen(false);
      setValue("");
      setReason("");
      await queryClient.invalidateQueries();
      toast.success("Deadline changed. Participants have been notified.");
    },
    onError: (error: unknown) => {
      const mapped = mapGraphqlErrorDetailed(error);
      if (mapped.code === "VERSION_CONFLICT") {
        // Never overwrite silently. Refetch the preview so the organizer sees the current
        // schedule and decides again against it.
        void preview.refetch();
        toast.error(
          "Someone else changed this schedule while you were reviewing. The figures below have been refreshed — check them and try again.",
        );
        return;
      }
      toast.error(mapped.message);
    },
  });

  const data = preview.data?.challengeDeadlineChangePreview;
  const blocking = data?.warnings.includes("DEADLINE_IN_PAST") ?? false;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Change submission deadline</Button>
      </DialogTrigger>

      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Change the submission deadline</DialogTitle>
          <DialogDescription>
            Participants are notified and will replan around this. Review what it affects
            before confirming.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border p-3">
            <p className="text-caption text-muted-foreground">Current deadline</p>
            <p className="text-supporting font-medium">
              {currentDeadline
                ? formatAbsolute(currentDeadline, { timeZone: timezone })
                : "Not set"}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-deadline">New deadline</Label>
            <Input
              id="new-deadline"
              type="datetime-local"
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
            <p className="text-caption text-muted-foreground">
              Entered in your local time and stored against the challenge timezone (
              {timezone}).
            </p>
          </div>

          {preview.isLoading && iso && (
            <p className="text-supporting text-muted-foreground">
              Checking what this would affect…
            </p>
          )}

          {data && (
            <Surface
              tone={data.warnings.length > 0 ? "warning" : "info"}
              className="space-y-3"
            >
              <div className="grid gap-2 sm:grid-cols-2">
                <Figure label="Participants notified" value={data.affectedParticipantCount} />
                <Figure label="Draft submissions" value={data.affectedDraftSubmissionCount} />
                <Figure
                  label="Already submitted"
                  value={data.finalizedSubmissionCount}
                />
                <Figure
                  label="Change"
                  value={describeDelta(data.deltaMinutes)}
                />
              </div>

              <p className="text-caption">
                Challenge is currently in the{" "}
                <strong>{data.currentPhase.replaceAll("_", " ").toLowerCase()}</strong> phase.
              </p>

              {data.warnings.length > 0 && (
                <ul className="space-y-1.5">
                  {data.warnings.map((warning) => (
                    <li key={warning} className="flex items-start gap-2 text-caption">
                      <AlertTriangle
                        className="mt-0.5 size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{WARNING_TEXT[warning] ?? warning.replaceAll("_", " ")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Surface>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="deadline-reason">
              Reason <span className="text-muted-foreground">(required)</span>
            </Label>
            <Textarea
              id="deadline-reason"
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Recorded in the audit log and visible to other organizers."
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            // Blocked outright on a past date; otherwise the organizer may proceed with
            // warnings, having been told what they mean.
            disabled={!data || !reason.trim() || blocking || push.isPending}
            onClick={() =>
              push.mutateAsync({
                orgId,
                challengeId,
                newDeadline: data!.proposedDeadline,
                // The version that was previewed, not a freshly-read one — that is what makes
                // a concurrent edit detectable.
                expectedVersion: data!.scheduleVersion,
                reason: reason.trim(),
              })
            }
          >
            {push.isPending ? "Changing…" : "Change deadline"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Figure({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-caption opacity-80">{label}</p>
      <p className="text-card-title font-medium tabular-nums">{value}</p>
    </div>
  );
}

/** Turns a signed minute delta into something readable at a glance. */
function describeDelta(deltaMinutes: number): string {
  if (deltaMinutes === 0) return "No change";
  const direction = deltaMinutes > 0 ? "later" : "earlier";
  const minutes = Math.abs(deltaMinutes);
  if (minutes < 60) return `${minutes} min ${direction}`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ${direction}`;
  return `${Math.round(hours / 24)} days ${direction}`;
}
