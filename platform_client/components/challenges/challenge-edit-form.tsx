"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useArchiveChallengeMutation,
  useChallengePublishReadinessQuery,
  usePublishChallengeMutation,
  usePushChallengeDeadlineMutation,
  useUpdateChallengeMutation,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/backend/query-keys";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

const EDIT_STEPS = [
  "Basics",
  "Timeline and registration",
  "Team and visibility rules",
  "Review",
] as const;

export type ChallengeEditModel = {
  id: string;
  title: string;
  description: string | null;
  administrativeStatus: string;
  operationalPhase: string;
  visibility: string;
  timezone: string;
  registrationMode: string;
  registrationApprovalRequired: boolean;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  teamFormationOpensAt: string | null;
  teamFormationClosesAt: string | null;
  startsAt: string | null;
  endsAt: string | null;
  submissionDeadline: string | null;
  tags: string[];
  allowMultipleTeams: boolean;
  resultsPublic: boolean;
  submissionsPublic: boolean;
  maxTeamSize: number;
  scheduleVersion: number;
  version: number;
};

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(v: string): string | null {
  if (!v) return null;
  return new Date(v).toISOString();
}

export function ChallengeEditForm({
  orgId,
  challenge,
}: {
  orgId: string;
  challenge: ChallengeEditModel;
}) {
  const router = useRouter();
  const [deadlineOpen, setDeadlineOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [advanceAfterSave, setAdvanceAfterSave] = useState(false);
  const [newDeadline, setNewDeadline] = useState(
    toLocalInput(challenge.submissionDeadline),
  );
  const [deadlineReason, setDeadlineReason] = useState("");
  const [scheduleVersion, setScheduleVersion] = useState(
    challenge.scheduleVersion,
  );
  const [registrationApprovalRequired, setRegistrationApprovalRequired] =
    useState(challenge.registrationApprovalRequired);
  const [resultsPublic, setResultsPublic] = useState(challenge.resultsPublic);
  const [submissionsPublic, setSubmissionsPublic] = useState(
    challenge.submissionsPublic,
  );
  const readiness = useChallengePublishReadinessQuery(
    { orgId, challengeId: challenge.id },
    {
      queryKey: queryKeys.challengePublishReadiness(orgId, challenge.id),
      enabled: challenge.administrativeStatus === "DRAFT",
      retry: false,
    },
  );
  const [allowMultipleTeams, setAllowMultipleTeams] = useState(
    challenge.allowMultipleTeams,
  );

  const update = useUpdateChallengeMutation({
    onSuccess: (data) => {
      setScheduleVersion(data.updateChallenge.scheduleVersion);
      toast.success("Challenge updated");
      if (advanceAfterSave) {
        setStep((current) =>
          Math.min(current + 1, EDIT_STEPS.length - 1),
        );
        setAdvanceAfterSave(false);
      }
      router.refresh();
      void readiness.refetch();
    },
    onError: (err) => {
      setAdvanceAfterSave(false);
      toast.error(mapGraphqlError(err));
    },
  });

  const publish = usePublishChallengeMutation({
    onSuccess: () => {
      toast.success("Challenge published");
      router.refresh();
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const pushDeadline = usePushChallengeDeadlineMutation({
    onSuccess: (data) => {
      setScheduleVersion(data.pushChallengeDeadline.scheduleVersion);
      setDeadlineOpen(false);
      toast.success("Deadline updated");
      router.refresh();
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const archive = useArchiveChallengeMutation({
    onSuccess: () => {
      setArchiveOpen(false);
      toast.success("Challenge archived");
      router.refresh();
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const isDraft = challenge.administrativeStatus === "DRAFT";

  return (
    <div className="space-y-6">
      <nav aria-label="Challenge editor steps">
        <ol className="grid gap-2 sm:grid-cols-4">
          {EDIT_STEPS.map((label, index) => (
            <li key={label}>
              <button
                type="button"
                className={`w-full rounded-md border px-3 py-2 text-left text-sm ${
                  index === step
                    ? "border-primary bg-primary/5 font-medium text-primary"
                    : "text-muted-foreground"
                }`}
                aria-current={index === step ? "step" : undefined}
                onClick={() => setStep(index)}
              >
                {index + 1}. {label}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <form
        className="space-y-4 rounded-xl border bg-card p-6"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          update.mutate({
            orgId,
            challengeId: challenge.id,
            title: String(fd.get("title") ?? ""),
            description: String(fd.get("description") ?? "") || null,
            visibility: String(fd.get("visibility") ?? "PUBLIC") as
              | "PUBLIC"
              | "PRIVATE",
            timezone: String(fd.get("timezone") ?? "UTC"),
            registrationMode: String(
              fd.get("registrationMode") ?? "OPEN",
            ) as "OPEN" | "INVITE_ONLY" | "CLOSED",
            registrationApprovalRequired,
            registrationOpensAt: fromLocalInput(
              String(fd.get("registrationOpensAt") ?? ""),
            ),
            registrationClosesAt: fromLocalInput(
              String(fd.get("registrationClosesAt") ?? ""),
            ),
            teamFormationOpensAt: fromLocalInput(
              String(fd.get("teamFormationOpensAt") ?? ""),
            ),
            teamFormationClosesAt: fromLocalInput(
              String(fd.get("teamFormationClosesAt") ?? ""),
            ),
            startsAt: fromLocalInput(String(fd.get("startsAt") ?? "")),
            endsAt: fromLocalInput(String(fd.get("endsAt") ?? "")),
            submissionDeadline: fromLocalInput(
              String(fd.get("submissionDeadline") ?? ""),
            ),
            tags: String(fd.get("tags") ?? "")
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean),
            maxTeamSize: Number(fd.get("maxTeamSize") ?? 5),
            allowMultipleTeams,
            resultsPublic,
            submissionsPublic,
          });
        }}
      >
        <fieldset hidden={step !== 0} className="space-y-4">
          <legend className="font-semibold">Basics and public story</legend>
        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            name="title"
            defaultValue={challenge.title}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            name="description"
            rows={6}
            defaultValue={challenge.description ?? ""}
          />
        </div>
        </fieldset>
        <fieldset hidden={step !== 1} className="space-y-4">
          <legend className="font-semibold">
            Timeline, timezone, and registration
          </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="visibility">Visibility</Label>
            <select
              id="visibility"
              name="visibility"
              defaultValue={challenge.visibility}
              className="flex h-9 w-full rounded-md border bg-transparent px-3 text-sm"
            >
              <option value="PUBLIC">PUBLIC</option>
              <option value="PRIVATE">PRIVATE</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="maxTeamSize">Max team size</Label>
            <Input
              id="maxTeamSize"
              name="maxTeamSize"
              type="number"
              min={1}
              defaultValue={challenge.maxTeamSize}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="timezone">IANA timezone</Label>
            <Input
              id="timezone"
              name="timezone"
              defaultValue={challenge.timezone}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="registrationMode">Registration mode</Label>
            <select
              id="registrationMode"
              name="registrationMode"
              defaultValue={challenge.registrationMode}
              className="flex h-9 w-full rounded-md border bg-transparent px-3 text-sm"
            >
              <option value="OPEN">Open</option>
              <option value="INVITE_ONLY">Invitation only</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="startsAt">Starts at</Label>
            <Input
              id="startsAt"
              name="startsAt"
              type="datetime-local"
              defaultValue={toLocalInput(challenge.startsAt)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="registrationOpensAt">
              Registration opens
            </Label>
            <Input
              id="registrationOpensAt"
              name="registrationOpensAt"
              type="datetime-local"
              defaultValue={toLocalInput(challenge.registrationOpensAt)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="registrationClosesAt">
              Registration closes
            </Label>
            <Input
              id="registrationClosesAt"
              name="registrationClosesAt"
              type="datetime-local"
              defaultValue={toLocalInput(challenge.registrationClosesAt)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="teamFormationOpensAt">
              Team formation opens
            </Label>
            <Input
              id="teamFormationOpensAt"
              name="teamFormationOpensAt"
              type="datetime-local"
              defaultValue={toLocalInput(challenge.teamFormationOpensAt)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="teamFormationClosesAt">
              Team formation closes
            </Label>
            <Input
              id="teamFormationClosesAt"
              name="teamFormationClosesAt"
              type="datetime-local"
              defaultValue={toLocalInput(challenge.teamFormationClosesAt)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="endsAt">Ends at</Label>
            <Input
              id="endsAt"
              name="endsAt"
              type="datetime-local"
              defaultValue={toLocalInput(challenge.endsAt)}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="submissionDeadline">Submission deadline</Label>
            <Input
              id="submissionDeadline"
              name="submissionDeadline"
              type="datetime-local"
              defaultValue={toLocalInput(challenge.submissionDeadline)}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="tags">Tags (comma-separated)</Label>
            <Input
              id="tags"
              name="tags"
              defaultValue={challenge.tags.join(", ")}
            />
          </div>
        </div>
        </fieldset>
        <fieldset hidden={step !== 2} className="space-y-4">
          <legend className="font-semibold">
            Participation and result visibility
          </legend>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={registrationApprovalRequired}
              onCheckedChange={setRegistrationApprovalRequired}
            />
            Registration approval required
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={allowMultipleTeams}
              onCheckedChange={setAllowMultipleTeams}
            />
            Allow multiple teams
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={resultsPublic}
              onCheckedChange={setResultsPublic}
            />
            Results public
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={submissionsPublic}
              onCheckedChange={setSubmissionsPublic}
            />
            Submissions public
          </label>
        </div>
        </fieldset>
        <fieldset hidden={step !== 3} className="space-y-3">
          <legend className="font-semibold">Review this draft</legend>
          <p className="text-sm text-muted-foreground">
            Review the public visibility, {challenge.timezone} timezone,
            registration mode, schedule, team limit, submission visibility,
            and result visibility before publishing. Rubric and judge readiness
            are managed in their dedicated workspaces.
          </p>
        </fieldset>
        <div className="flex flex-wrap gap-2 border-t pt-4">
          <Button
            type="button"
            variant="outline"
            disabled={step === 0 || update.isPending}
            onClick={() => setStep((current) => Math.max(0, current - 1))}
          >
            Back
          </Button>
          <Button
            type="submit"
            disabled={update.isPending}
            onClick={() =>
              setAdvanceAfterSave(step < EDIT_STEPS.length - 1)
            }
          >
            {update.isPending
              ? "Saving…"
              : step < EDIT_STEPS.length - 1
                ? "Save and continue"
                : "Save reviewed draft"}
          </Button>
        </div>
      </form>

      <div className="flex flex-wrap gap-2">
        {isDraft ? (
          <div className="mb-2 w-full rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Publish readiness</h3>
              <span className="rounded-full border px-2 py-0.5 text-xs">
                {readiness.isLoading
                  ? "Checking…"
                  : readiness.data?.challengePublishReadiness.ready
                    ? "Ready"
                    : "Blocked"}
              </span>
            </div>
            {(readiness.data?.challengePublishReadiness.issues.length ?? 0) >
            0 ? (
              <ul
                className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground"
                role="alert"
              >
                {readiness.data!.challengePublishReadiness.issues.map(
                  (issue, index) => (
                    <li key={`${issue.code}-${issue.field ?? index}`}>
                      {issue.message}
                      {issue.field ? ` (${issue.field})` : ""}
                    </li>
                  ),
                )}
              </ul>
            ) : null}
          </div>
        ) : null}
        {isDraft ? (
          <Button
            onClick={() => setPublishOpen(true)}
            disabled={
              publish.isPending ||
              readiness.isLoading ||
              !readiness.data?.challengePublishReadiness.ready
            }
          >
            Publish
          </Button>
        ) : null}
        <Button variant="outline" onClick={() => setDeadlineOpen(true)}>
          Push deadline…
        </Button>
        <Button variant="destructive" onClick={() => setArchiveOpen(true)}>
          Archive…
        </Button>
      </div>

      <ConfirmDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        title="Publish this challenge?"
        description={`This makes the ${challenge.visibility.toLowerCase()} challenge discoverable according to its visibility, uses ${challenge.timezone} for its schedule, and enables the configured registration and participation rules. Backend readiness validation remains authoritative.`}
        confirmLabel="Publish challenge"
        loading={publish.isPending}
        onConfirm={() =>
          publish.mutate({ orgId, challengeId: challenge.id })
        }
      />

      <ConfirmDialog
        open={deadlineOpen}
        onOpenChange={setDeadlineOpen}
        title="Push submission deadline?"
        description="This reschedules automation and is audited. Confirm the new deadline carefully."
        confirmLabel="Push deadline"
        loading={pushDeadline.isPending}
        onConfirm={() => {
          const iso = fromLocalInput(newDeadline);
          if (!iso) {
            toast.error("Pick a valid deadline");
            return;
          }
          if (!deadlineReason.trim()) {
            toast.error("Explain why the deadline is changing");
            return;
          }
          pushDeadline.mutate({
            orgId,
            challengeId: challenge.id,
            newDeadline: iso,
            expectedVersion: scheduleVersion,
            reason: deadlineReason.trim(),
          });
        }}
      />

      {/* Deadline picker shown above dialog via separate control */}
      {deadlineOpen ? (
        <div className="rounded-lg border p-3">
          <Label htmlFor="newDeadline">New deadline</Label>
          <Input
            id="newDeadline"
            type="datetime-local"
            className="mt-1"
            value={newDeadline}
            onChange={(e) => setNewDeadline(e.target.value)}
          />
          <Label htmlFor="deadlineReason" className="mt-3">
            Reason for changing the deadline
          </Label>
          <Textarea
            id="deadlineReason"
            className="mt-1"
            value={deadlineReason}
            onChange={(event) => setDeadlineReason(event.target.value)}
            required
          />
        </div>
      ) : null}

      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title="Archive this challenge?"
        description="Archiving is a consequential lifecycle action and is audited."
        confirmLabel="Archive"
        variant="destructive"
        loading={archive.isPending}
        onConfirm={() =>
          archive.mutate({ orgId, challengeId: challenge.id })
        }
      />
    </div>
  );
}
