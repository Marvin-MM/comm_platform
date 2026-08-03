"use client";

import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { StatusBadge } from "@/components/shared/status-badge";
import { Surface, FieldStack } from "@/components/design-system/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { queryKeys } from "@/lib/backend/query-keys";
import { mapGraphqlErrorDetailed } from "@/lib/backend/errors";
import {
  useActivateJudgingPolicyMutation,
  useDefineJudgingPolicyMutation,
  useJudgingPolicyQuery,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";
import type {
  DisqualificationHandling,
  JudgeNormalization,
  JudgingMethod,
  MissingScoreTreatment,
  TieBreakRule,
} from "@/lib/graphql/generated/client/graphql";

/**
 * The judging aggregation policy editor (§26.2).
 *
 * Until this existed, `judgingPolicy`, `defineJudgingPolicy` and `activateJudgingPolicy` were
 * in the schema and unreachable, so **every challenge published results under the hard-coded
 * default** and the result-preparation screen rendered the policy as an opaque JSON blob. An
 * organizer could neither see nor change how scores were combined.
 *
 * The governance is what makes this safe and is surfaced rather than hidden: a draft is
 * editable, an active policy is immutable, and activation is refused once any scorecard has
 * been finalized. That is deliberate — the rules under which people were scored must be fixed
 * before scoring starts and provable afterwards.
 */

const METHODS: ReadonlyArray<{ value: JudgingMethod; label: string; hint: string }> = [
  { value: "WEIGHTED_MEAN", label: "Weighted mean", hint: "Rubric criterion weights apply within each card." },
  { value: "MEAN", label: "Mean", hint: "Every judge's card counts equally." },
  { value: "MEDIAN", label: "Median", hint: "Resistant to a single outlying judge." },
  { value: "TRIMMED_MEAN", label: "Trimmed mean", hint: "Drops a fraction from each end before averaging." },
];

const MISSING_SCORE: ReadonlyArray<{ value: MissingScoreTreatment; label: string }> = [
  { value: "INCOMPLETE", label: "Treat the card as incomplete" },
  { value: "TREAT_AS_MINIMUM", label: "Score the criterion at its minimum" },
  { value: "IGNORE", label: "Ignore the criterion for that judge" },
];

const NORMALIZATION: ReadonlyArray<{ value: JudgeNormalization; label: string }> = [
  { value: "NONE", label: "None" },
  { value: "Z_SCORE", label: "Z-score per judge" },
];

const DISQUALIFICATION: ReadonlyArray<{ value: DisqualificationHandling; label: string }> = [
  { value: "EXCLUDE", label: "Exclude from the ranking" },
  { value: "RANK_LAST", label: "Rank last" },
];

const TIE_BREAK_RULES: ReadonlyArray<{ value: TieBreakRule; label: string }> = [
  { value: "AGGREGATE_SCORE_DESC", label: "Higher aggregate score" },
  { value: "JUDGE_COUNT_DESC", label: "More judges" },
  { value: "HIGHEST_SINGLE_SCORE_DESC", label: "Higher single score" },
  { value: "LOWEST_SINGLE_SCORE_DESC", label: "Higher lowest score" },
  { value: "MEDIAN_SCORE_DESC", label: "Higher median" },
  { value: "SUBMISSION_ID_ASC", label: "Submission identifier (always decides)" },
];

/**
 * Typed against the generated schema unions rather than `string`.
 *
 * With `enumsAsTypes` these are string unions, so a value the backend does not accept becomes
 * a compile error here instead of a `VALIDATION_FAILED` the organizer discovers after filling
 * in the whole form — and a new enum member added on the server surfaces as a type error in
 * the option lists below.
 */
type Draft = {
  method: JudgingMethod;
  trimFraction: number;
  minimumCompletedJudges: number;
  missingScoreTreatment: MissingScoreTreatment;
  judgeNormalization: JudgeNormalization;
  decimalPlaces: number;
  disqualificationHandling: DisqualificationHandling;
  finalistCount: string;
  blindJudging: boolean;
  tieBreakSequence: TieBreakRule[];
};

export function JudgingPolicyEditor({
  orgId,
  challengeId,
  roundId = null,
}: {
  orgId: string;
  challengeId: string;
  roundId?: string | null;
}) {
  const queryClient = useQueryClient();
  const key = queryKeys.judgingPolicy(orgId, challengeId, roundId);
  const [activateOpen, setActivateOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);

  const policy = useJudgingPolicyQuery({ orgId, challengeId, roundId }, { queryKey: key });

  const define = useDefineJudgingPolicyMutation({
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key });
      toast.success("Draft policy saved. It is not in force until you activate it.");
    },
    onError: (error: unknown) => toast.error(mapGraphqlErrorDetailed(error).message),
  });

  const activate = useActivateJudgingPolicyMutation({
    onSuccess: async () => {
      setActivateOpen(false);
      setReason("");
      await queryClient.invalidateQueries({ queryKey: key });
      toast.success("Policy activated. It now governs how results are aggregated.");
    },
    onError: (error: unknown) => toast.error(mapGraphqlErrorDetailed(error).message),
  });

  if (policy.isLoading) return <ListSkeleton rows={5} />;
  if (policy.isError) {
    return (
      <ErrorState
        message={mapGraphqlErrorDetailed(policy.error).message}
        onRetry={() => void policy.refetch()}
      />
    );
  }

  const pair = policy.data?.judgingPolicy;
  const active = pair?.active ?? null;
  const existingDraft = pair?.draft ?? null;
  // `effective` is what preparation would apply *right now* — the active policy, or the
  // documented default when none is configured. Showing `active` alone would make an
  // unconfigured round look ungoverned when it is in fact using well-defined defaults.
  const effective = pair?.effective ?? null;

  const values: Draft = draft ?? {
    method: existingDraft?.method ?? effective?.method ?? "WEIGHTED_MEAN",
    trimFraction: existingDraft?.trimFraction ?? effective?.trimFraction ?? 0,
    minimumCompletedJudges:
      existingDraft?.minimumCompletedJudges ?? effective?.minimumCompletedJudges ?? 1,
    missingScoreTreatment:
      existingDraft?.missingScoreTreatment ?? effective?.missingScoreTreatment ?? "INCOMPLETE",
    judgeNormalization:
      existingDraft?.judgeNormalization ?? effective?.judgeNormalization ?? "NONE",
    decimalPlaces: existingDraft?.decimalPlaces ?? effective?.decimalPlaces ?? 4,
    disqualificationHandling:
      existingDraft?.disqualificationHandling ??
      effective?.disqualificationHandling ??
      "EXCLUDE",
    finalistCount: String(
      existingDraft?.finalistCount ?? effective?.finalistCount ?? "",
    ),
    blindJudging: existingDraft?.blindJudging ?? effective?.blindJudging ?? false,
    tieBreakSequence: [
      ...(existingDraft?.tieBreakSequence ??
        effective?.tieBreakSequence ?? ["AGGREGATE_SCORE_DESC", "SUBMISSION_ID_ASC"]),
    ],
  };

  const update = (patch: Partial<Draft>) => setDraft({ ...values, ...patch });

  const toggleTieBreak = (rule: TieBreakRule) => {
    const present = values.tieBreakSequence.includes(rule);
    // The sequence must end with a rule that always decides, or ranking is ambiguous — the
    // server refuses otherwise (`TIE_BREAK_SEQUENCE_NOT_TOTAL`). Keeping the terminal rule
    // pinned last here means the organizer cannot build an invalid sequence by accident.
    const withoutTerminal = values.tieBreakSequence.filter(
      (r) => r !== "SUBMISSION_ID_ASC",
    );
    const next = present
      ? withoutTerminal.filter((r) => r !== rule)
      : [...withoutTerminal, rule];
    update({ tieBreakSequence: [...next, "SUBMISSION_ID_ASC"] });
  };

  return (
    <div className="space-y-4">
      {active && (
        <Surface tone="info" className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-heading text-card-title text-status-info-foreground">
              Active policy — version {active.versionNumber}
            </h3>
            <StatusBadge status={active.status} kind="generic" />
          </div>
          <p className="text-supporting text-status-info-foreground">
            An active policy is immutable. To change the rules, edit the draft below and
            activate it as a new version — the current one is retired, not overwritten.
          </p>
        </Surface>
      )}

      <Surface className="space-y-4">
        <div className="space-y-1">
          <h3 className="font-heading text-section-title">
            {existingDraft ? "Draft policy" : "Define a policy"}
          </h3>
          <p className="text-supporting text-muted-foreground">
            How individual judges&rsquo; scorecards are combined into one ranked result.
            {!active && " Until a policy is activated, the documented defaults apply."}
          </p>
        </div>

        <FieldStack>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="policy-method">Aggregation method</Label>
              <Select
                value={values.method}
                onValueChange={(value) => {
                  const method = value as JudgingMethod;
                  // A trim fraction is only meaningful for a trimmed mean, and the server
                  // refuses the combination. Clear it rather than let the form hold a value
                  // that will be rejected on save.
                  update({
                    method,
                    trimFraction: method === "TRIMMED_MEAN" ? values.trimFraction : 0,
                  });
                }}
              >
                <SelectTrigger id="policy-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {METHODS.map((method) => (
                    <SelectItem key={method.value} value={method.value}>
                      {method.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-caption text-muted-foreground">
                {METHODS.find((m) => m.value === values.method)?.hint}
              </p>
            </div>

            {values.method === "TRIMMED_MEAN" && (
              <div className="space-y-1.5">
                <Label htmlFor="policy-trim">Trim fraction from each end</Label>
                <Input
                  id="policy-trim"
                  type="number"
                  min={0}
                  max={0.49}
                  step={0.05}
                  value={values.trimFraction}
                  onChange={(event) =>
                    update({ trimFraction: Number(event.target.value) })
                  }
                />
                <p className="text-caption text-muted-foreground">
                  Below 0.5 — trimming half from each end would remove every score.
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="policy-min-judges">Minimum completed judges</Label>
              <Input
                id="policy-min-judges"
                type="number"
                min={1}
                max={100}
                value={values.minimumCompletedJudges}
                onChange={(event) =>
                  update({ minimumCompletedJudges: Number(event.target.value) })
                }
              />
              <p className="text-caption text-muted-foreground">
                Publication is blocked for any submission scored by fewer judges than this.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="policy-missing">When a criterion has no score</Label>
              <Select
                value={values.missingScoreTreatment}
                onValueChange={(value) =>
                  update({ missingScoreTreatment: value as MissingScoreTreatment })
                }
              >
                <SelectTrigger id="policy-missing">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MISSING_SCORE.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="policy-normalization">Per-judge normalization</Label>
              <Select
                value={values.judgeNormalization}
                onValueChange={(value) =>
                  update({ judgeNormalization: value as JudgeNormalization })
                }
              >
                <SelectTrigger id="policy-normalization">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {NORMALIZATION.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-caption text-muted-foreground">
                Corrects for judges who score consistently high or low. Off by default —
                normalization is never applied silently.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="policy-disqualification">Disqualified entries</Label>
              <Select
                value={values.disqualificationHandling}
                onValueChange={(value) =>
                  update({
                    disqualificationHandling: value as DisqualificationHandling,
                  })
                }
              >
                <SelectTrigger id="policy-disqualification">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DISQUALIFICATION.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="policy-decimals">Decimal places</Label>
              <Input
                id="policy-decimals"
                type="number"
                min={0}
                max={10}
                value={values.decimalPlaces}
                onChange={(event) =>
                  update({ decimalPlaces: Number(event.target.value) })
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="policy-finalists">Finalist count</Label>
              <Input
                id="policy-finalists"
                type="number"
                min={1}
                placeholder="All ranked entries"
                value={values.finalistCount}
                onChange={(event) => update({ finalistCount: event.target.value })}
              />
              <p className="text-caption text-muted-foreground">
                Leave empty to mark every ranked submission a finalist.
              </p>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-label font-medium">Tie-break order</legend>
            <p className="text-caption text-muted-foreground">
              Applied in order until one decides. The submission identifier always comes last
              so a ranking is never ambiguous.
            </p>
            <div className="space-y-1.5">
              {TIE_BREAK_RULES.map((rule) => {
                const terminal = rule.value === "SUBMISSION_ID_ASC";
                const index = values.tieBreakSequence.indexOf(rule.value);
                return (
                  <label
                    key={rule.value}
                    className="flex items-center gap-2 text-supporting"
                  >
                    <input
                      type="checkbox"
                      className="size-4"
                      checked={index >= 0}
                      disabled={terminal}
                      onChange={() => toggleTieBreak(rule.value)}
                    />
                    <span className={terminal ? "text-muted-foreground" : undefined}>
                      {index >= 0 && (
                        <span className="mr-1.5 text-caption text-muted-foreground">
                          {index + 1}.
                        </span>
                      )}
                      {rule.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="flex items-start gap-3 rounded-lg border p-3">
            <Switch
              id="policy-blind"
              checked={values.blindJudging}
              onCheckedChange={(blindJudging) => update({ blindJudging })}
            />
            <div className="space-y-1">
              <Label htmlFor="policy-blind">Blind judging</Label>
              <p className="text-caption text-muted-foreground">
                Judges see submissions without team or participant identity. Enforced on the
                server, so identity never reaches a judge&rsquo;s browser. Organizers keep
                their full view — they need it to run the event.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              disabled={define.isPending}
              onClick={() =>
                define.mutateAsync({
                  orgId,
                  challengeId,
                  roundId,
                  method: values.method,
                  trimFraction: values.trimFraction,
                  minimumCompletedJudges: values.minimumCompletedJudges,
                  missingScoreTreatment: values.missingScoreTreatment,
                  judgeNormalization: values.judgeNormalization,
                  tieBreakSequence: values.tieBreakSequence,
                  decimalPlaces: values.decimalPlaces,
                  disqualificationHandling: values.disqualificationHandling,
                  finalistCount: values.finalistCount
                    ? Number(values.finalistCount)
                    : null,
                  blindJudging: values.blindJudging,
                })
              }
            >
              {define.isPending ? "Saving…" : "Save draft"}
            </Button>

            {existingDraft && (
              <Button variant="outline" onClick={() => setActivateOpen(true)}>
                Activate this policy
              </Button>
            )}
          </div>
        </FieldStack>
      </Surface>

      <ConfirmDialog
        open={activateOpen}
        onOpenChange={setActivateOpen}
        title="Activate this judging policy?"
        description={
          <>
            <p>
              This becomes the rules under which results are aggregated and ranked. Once
              active it is immutable — changing anything later means creating a new version,
              which leaves a version history.
            </p>
            <p>
              Activation is refused if any scorecard for this round has already been
              finalized. Scoring rules cannot change after judging has started.
            </p>
            {active && (
              <p>Version {active.versionNumber} will be retired, not deleted.</p>
            )}
          </>
        }
        confirmLabel="Activate policy"
        loading={activate.isPending}
        onConfirm={() =>
          activate.mutateAsync({
            orgId,
            policyId: existingDraft!.id,
            reason: reason.trim() || null,
          })
        }
      >
        <div className="space-y-1.5 pt-2">
          <Label htmlFor="activate-reason">Reason (optional)</Label>
          <Input
            id="activate-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Recorded in the audit log."
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
