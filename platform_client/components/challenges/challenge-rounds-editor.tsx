"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mapGraphqlError } from "@/lib/backend/errors";
import { queryKeys } from "@/lib/backend/query-keys";
import {
  useChallengeQuery,
  useChallengeRoundsQuery,
  useCreateChallengeRoundMutation,
  useDeleteChallengeRoundMutation,
  useUpdateChallengeRoundMutation,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

type RoundDraft = {
  id?: string;
  version?: number;
  sequence: string;
  name: string;
  submissionOpensAt: string;
  submissionClosesAt: string;
  judgingOpensAt: string;
  judgingClosesAt: string;
  plannedResultsAt: string;
  reason: string;
};

const emptyDraft = (): RoundDraft => ({
  sequence: "1",
  name: "",
  submissionOpensAt: "",
  submissionClosesAt: "",
  judgingOpensAt: "",
  judgingClosesAt: "",
  plannedResultsAt: "",
  reason: "",
});

export function ChallengeRoundsEditor({
  orgId,
  challengeId,
  challengeVersion,
  timezone,
}: {
  orgId: string;
  challengeId: string;
  challengeVersion: number;
  timezone: string;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<RoundDraft>(emptyDraft);
  const [deleting, setDeleting] = useState<{
    id: string;
    version: number;
  } | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const challengeQuery = useChallengeQuery(
    { id: challengeId },
    { queryKey: queryKeys.challenge(orgId, challengeId) },
  );
  const effectiveChallengeVersion =
    challengeQuery.data?.challenge?.version ?? challengeVersion;

  const query = useChallengeRoundsQuery(
    { orgId, challengeId },
    { queryKey: queryKeys.challengeRounds(orgId, challengeId) },
  );

  async function refreshContract() {
    await Promise.all([
      qc.invalidateQueries({
        queryKey: queryKeys.challengeRounds(orgId, challengeId),
      }),
      qc.invalidateQueries({
        queryKey:
          queryKeys.challengePublishReadiness(orgId, challengeId),
      }),
      qc.invalidateQueries({
        queryKey: queryKeys.challenge(orgId, challengeId),
      }),
    ]);
    router.refresh();
  }

  function mutationError(error: unknown) {
    const message = mapGraphqlError(error);
    toast.error(
      message.includes("version") || message.includes("changed")
        ? `${message} The current schedule is being refreshed; review it before retrying.`
        : message,
    );
    void refreshContract();
  }

  const create = useCreateChallengeRoundMutation({
    onSuccess: async () => {
      setDraft(emptyDraft());
      await refreshContract();
      toast.success("Challenge round created");
    },
    onError: mutationError,
  });
  const update = useUpdateChallengeRoundMutation({
    onSuccess: async () => {
      setDraft(emptyDraft());
      await refreshContract();
      toast.success("Challenge round updated");
    },
    onError: mutationError,
  });
  const remove = useDeleteChallengeRoundMutation({
    onSuccess: async () => {
      setDeleting(null);
      setDeleteReason("");
      await refreshContract();
      toast.success("Challenge round removed");
    },
    onError: mutationError,
  });

  const roundInput = () => ({
    sequence: Number(draft.sequence),
    name: draft.name.trim(),
    submissionOpensAt: normalizeDate(draft.submissionOpensAt),
    submissionClosesAt: normalizeDate(draft.submissionClosesAt),
    judgingOpensAt: normalizeDate(draft.judgingOpensAt),
    judgingClosesAt: normalizeDate(draft.judgingClosesAt),
    plannedResultsAt: normalizeDate(draft.plannedResultsAt),
  });

  const pending =
    create.isPending ||
    update.isPending ||
    remove.isPending ||
    challengeQuery.isFetching;
  return (
    <section className="space-y-5 rounded-xl border bg-card p-5">
      <div>
        <h3 className="font-semibold">Rounds and schedule versions</h3>
        <p className="text-sm text-muted-foreground">
          Dates must include an offset, for example
          {" "}
          <code>2026-08-18T23:59:00+03:00</code>. Challenge timezone:{" "}
          {timezone}. Every change requires a reason and optimistic versions.
        </p>
      </div>

      {query.isLoading ? (
        <p className="text-sm" role="status">
          Loading rounds…
        </p>
      ) : (
        <ul className="space-y-2">
          {(query.data?.challengeRounds ?? []).map((round) => (
            <li
              key={round.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3"
            >
              <div>
                <p className="font-medium">
                  {round.sequence}. {round.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  Submissions {formatDate(round.submissionOpensAt)} –{" "}
                  {formatDate(round.submissionClosesAt)} · judging{" "}
                  {formatDate(round.judgingOpensAt)} –{" "}
                  {formatDate(round.judgingClosesAt)} · version {round.version}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() =>
                    setDraft({
                      id: round.id,
                      version: round.version,
                      sequence: String(round.sequence),
                      name: round.name,
                      submissionOpensAt: round.submissionOpensAt ?? "",
                      submissionClosesAt: round.submissionClosesAt ?? "",
                      judgingOpensAt: round.judgingOpensAt ?? "",
                      judgingClosesAt: round.judgingClosesAt ?? "",
                      plannedResultsAt: round.plannedResultsAt ?? "",
                      reason: "",
                    })
                  }
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={pending}
                  onClick={() =>
                    setDeleting({ id: round.id, version: round.version })
                  }
                >
                  Delete…
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form
        className="grid gap-3 rounded-lg border p-4 md:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          const round = roundInput();
          const dates = [
            round.submissionOpensAt,
            round.submissionClosesAt,
            round.judgingOpensAt,
            round.judgingClosesAt,
            round.plannedResultsAt,
          ].filter(Boolean);
          if (
            !Number.isInteger(round.sequence) ||
            round.sequence < 1 ||
            !round.name ||
            !draft.reason.trim() ||
            dates.some((value) => Number.isNaN(Date.parse(value!)))
          ) {
            toast.error(
              "Enter a sequence, name, reason, and valid offset-aware dates.",
            );
            return;
          }
          if (draft.id && draft.version !== undefined) {
            update.mutate({
              orgId,
              challengeId,
              roundId: draft.id,
              expectedChallengeVersion: effectiveChallengeVersion,
              expectedRoundVersion: draft.version,
              reason: draft.reason.trim(),
              round,
            });
          } else {
            create.mutate({
              orgId,
              challengeId,
              expectedChallengeVersion: effectiveChallengeVersion,
              reason: draft.reason.trim(),
              round,
            });
          }
        }}
      >
        <h4 className="font-medium md:col-span-2">
          {draft.id ? "Edit round" : "Add round"}
        </h4>
        <Field
          id="round-sequence"
          label="Sequence"
          value={draft.sequence}
          type="number"
          onChange={(sequence) =>
            setDraft((current) => ({ ...current, sequence }))
          }
        />
        <Field
          id="round-name"
          label="Name"
          value={draft.name}
          onChange={(name) => setDraft((current) => ({ ...current, name }))}
        />
        <Field
          id="submission-opens"
          label="Submission opens"
          value={draft.submissionOpensAt}
          onChange={(submissionOpensAt) =>
            setDraft((current) => ({ ...current, submissionOpensAt }))
          }
        />
        <Field
          id="submission-closes"
          label="Submission closes"
          value={draft.submissionClosesAt}
          onChange={(submissionClosesAt) =>
            setDraft((current) => ({ ...current, submissionClosesAt }))
          }
        />
        <Field
          id="judging-opens"
          label="Judging opens"
          value={draft.judgingOpensAt}
          onChange={(judgingOpensAt) =>
            setDraft((current) => ({ ...current, judgingOpensAt }))
          }
        />
        <Field
          id="judging-closes"
          label="Judging closes"
          value={draft.judgingClosesAt}
          onChange={(judgingClosesAt) =>
            setDraft((current) => ({ ...current, judgingClosesAt }))
          }
        />
        <Field
          id="planned-results"
          label="Planned results"
          value={draft.plannedResultsAt}
          onChange={(plannedResultsAt) =>
            setDraft((current) => ({ ...current, plannedResultsAt }))
          }
        />
        <Field
          id="round-reason"
          label="Reason for this schedule change"
          value={draft.reason}
          required
          onChange={(reason) =>
            setDraft((current) => ({ ...current, reason }))
          }
        />
        <div className="flex gap-2 md:col-span-2">
          <Button type="submit" disabled={pending}>
            {draft.id ? "Save round change" : "Create round"}
          </Button>
          {draft.id ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setDraft(emptyDraft())}
            >
              Cancel edit
            </Button>
          ) : null}
        </div>
      </form>

      {deleting ? (
        <div className="rounded-lg border border-destructive/30 p-4">
          <Label htmlFor="delete-round-reason">
            Required reason for deleting the round
          </Label>
          <Input
            id="delete-round-reason"
            className="mt-2"
            value={deleteReason}
            onChange={(event) => setDeleteReason(event.target.value)}
          />
        </div>
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
            setDeleteReason("");
          }
        }}
        title="Delete this challenge round?"
        description="This changes the published schedule, is audited, and may affect participants and judging. The backend will reject stale versions."
        confirmLabel="Delete round"
        variant="destructive"
        loading={remove.isPending}
        onConfirm={() => {
          if (!deleting || !deleteReason.trim()) {
            toast.error("Enter the audit reason before deleting");
            return;
          }
          remove.mutate({
            orgId,
            challengeId,
            roundId: deleting.id,
            expectedChallengeVersion: effectiveChallengeVersion,
            expectedRoundVersion: deleting.version,
            reason: deleteReason.trim(),
          });
        }}
      />
    </section>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  required = false,
  type = "text",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: "text" | "number";
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        min={type === "number" ? 1 : undefined}
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function normalizeDate(value: string) {
  return value.trim() || null;
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString() : "not set";
}
