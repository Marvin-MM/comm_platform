"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { mapGraphqlError } from "@/lib/errors/map-graphql-error"
import {
  useDeclareJudgeConflictMutation,
  useConfirmJudgeNoConflictMutation,
  useMyScorecardsQuery,
  useRubricQuery,
  useSubmitScoreMutation,
  useSubmitScorecardMutation,
} from "@/lib/graphql/generated/hooks"
import { queryKeys } from "@/lib/graphql/query-keys"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useEffect, useRef, useState } from "react"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"

export function ScoreCardForm({
  orgId,
  challengeId,
  submissionId,
  conflictStatus: initialConflictStatus,
}: {
  orgId: string
  challengeId: string
  submissionId: string
  conflictStatus: string
}) {
  const qc = useQueryClient()
  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "saved" | "failed" | "offline"
  >("idle")
  const [overallComment, setOverallComment] = useState("")
  const [conflictReason, setConflictReason] = useState("")
  const [conflictStatus, setConflictStatus] = useState(initialConflictStatus)
  const [finalizeOpen, setFinalizeOpen] = useState(false)
  const [criterionDrafts, setCriterionDrafts] = useState<
    Record<string, { score: string; comment: string }>
  >({})
  const hydratedScorecard = useRef<string | null>(null)
  const rubric = useRubricQuery(
    { orgId, challengeId },
    { queryKey: queryKeys.rubric(orgId, challengeId) }
  )
  const scorecards = useMyScorecardsQuery(
    { orgId, challengeId },
    { queryKey: queryKeys.myScorecards(orgId, challengeId) }
  )
  const scorecard = scorecards.data?.myScorecards.find(
    (item) => item.submissionId === submissionId
  )

  useEffect(() => {
    if (!scorecard || hydratedScorecard.current === scorecard.id) return
    hydratedScorecard.current = scorecard.id
    setOverallComment(scorecard.overallComment ?? "")
    setCriterionDrafts(
      Object.fromEntries(
        scorecard.criterionScores.map((item) => [
          item.criterionId,
          { score: String(item.score), comment: item.comment ?? "" },
        ])
      )
    )
    setSaveState(scorecard.status === "SUBMITTED" ? "saved" : "idle")
  }, [scorecard])

  const mut = useSubmitScoreMutation({
    onSuccess: async () => {
      setSaveState("saved")
      await qc.invalidateQueries({
        queryKey: queryKeys.leaderboard(orgId, challengeId),
      })
      await qc.invalidateQueries({
        queryKey: queryKeys.myScorecards(orgId, challengeId),
      })
      toast.success("Draft score saved")
    },
    onError: (err) => {
      setSaveState("failed")
      toast.error(mapGraphqlError(err))
    },
  })
  const finalize = useSubmitScorecardMutation({
    onSuccess: async () => {
      setFinalizeOpen(false)
      setSaveState("saved")
      await qc.invalidateQueries({
        queryKey: queryKeys.myJudgeAssignments(orgId, challengeId),
      })
      await qc.invalidateQueries({
        queryKey: queryKeys.myScorecards(orgId, challengeId),
      })
      toast.success("Scorecard finalized and locked")
    },
    onError: (error: unknown) => {
      setSaveState("failed")
      toast.error(mapGraphqlError(error))
    },
  })
  const conflict = useDeclareJudgeConflictMutation({
    onSuccess: async () => {
      setConflictStatus("CONFLICT_DECLARED")
      await qc.invalidateQueries({
        queryKey: queryKeys.myJudgeAssignments(orgId, challengeId),
      })
      await qc.invalidateQueries({ queryKey: queryKeys.myWork })
      toast.success("Conflict declared; organizers have been notified")
    },
    onError: (error: unknown) => toast.error(mapGraphqlError(error)),
  })
  const noConflict = useConfirmJudgeNoConflictMutation({
    onSuccess: async () => {
      setConflictStatus("NO_CONFLICT")
      await Promise.all([
        qc.invalidateQueries({
          queryKey: queryKeys.myJudgeAssignments(orgId, challengeId),
        }),
        qc.invalidateQueries({ queryKey: queryKeys.myWork }),
      ])
      toast.success("No conflict confirmed — scoring is now available")
    },
    onError: (error: unknown) => toast.error(mapGraphqlError(error)),
  })

  useEffect(() => {
    const offline = () => setSaveState("offline")
    const online = () =>
      setSaveState((state) => (state === "offline" ? "idle" : state))
    window.addEventListener("offline", offline)
    window.addEventListener("online", online)
    if (!navigator.onLine) offline()
    return () => {
      window.removeEventListener("offline", offline)
      window.removeEventListener("online", online)
    }
  }, [])

  const criteria = rubric.data?.rubric?.criteria ?? []
  const locked = scorecard?.status === "SUBMITTED"
  const conflictConfirmed = conflictStatus === "NO_CONFLICT"
  const recused = conflictStatus === "CONFLICT_DECLARED"

  return (
    <div className="space-y-4">
      {recused ? (
        <p
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
          role="status"
        >
          You declared a conflict for this assignment. Scoring is disabled and
          the organizer has been notified.
        </p>
      ) : !conflictConfirmed ? (
        <section
          className="space-y-3 rounded-lg border border-sky-500/40 bg-sky-500/5 p-4"
          aria-labelledby={`conflict-decision-${submissionId}`}
        >
          <div>
            <h3
              id={`conflict-decision-${submissionId}`}
              className="font-medium"
            >
              Conflict declaration required
            </h3>
            <p className="text-sm text-muted-foreground">
              Review the submission before explicitly confirming that you can
              judge it impartially. Scores remain disabled until the backend
              records your decision.
            </p>
          </div>
          <Button
            type="button"
            disabled={noConflict.isPending}
            onClick={() =>
              noConflict.mutate({ orgId, challengeId, submissionId })
            }
          >
            {noConflict.isPending ? "Confirming…" : "Confirm no conflict"}
          </Button>
        </section>
      ) : null}
      <p className="text-xs text-muted-foreground" role="status">
        {saveState === "offline"
          ? "Offline — scores cannot be saved"
          : saveState === "saving"
            ? "Saving draft score…"
            : saveState === "saved"
              ? "Draft score saved on the server"
              : saveState === "failed"
                ? "Save failed — your entered values remain visible"
                : "Draft score changes are saved only when you choose Save"}
      </p>
      {scorecard ? (
        <p className="rounded-lg border bg-muted/30 p-3 text-sm">
          Scorecard {scorecard.status.toLowerCase()} · version{" "}
          {scorecard.version}
          {scorecard.submittedAt
            ? ` · finalized ${new Date(scorecard.submittedAt).toLocaleString()}`
            : ""}
          {scorecard.reopenedAt
            ? ` · reopened ${new Date(scorecard.reopenedAt).toLocaleString()}`
            : ""}
        </p>
      ) : null}
      {conflictConfirmed && criteria.length > 0 ? (
        <ul className="space-y-3">
          {criteria.map((c) => (
            <li key={c.id} className="rounded-lg border p-3">
              <form
                className="grid items-end gap-2 sm:grid-cols-[1fr_100px_auto]"
                onSubmit={(e) => {
                  e.preventDefault()
                  const fd = new FormData(e.currentTarget)
                  const draft = criterionDrafts[c.id]
                  const value = Number(draft?.score ?? fd.get("value"))
                  const comment =
                    (draft?.comment ?? String(fd.get("comment") ?? "")) || null
                  if (
                    Number.isNaN(value) ||
                    value < c.minimumScore ||
                    value > c.maxScore
                  ) {
                    toast.error(
                      `Enter a score from ${c.minimumScore} to ${c.maxScore}`
                    )
                    return
                  }
                  const precision = c.precision || 1
                  if (
                    Math.abs(
                      value / precision - Math.round(value / precision)
                    ) >
                    Number.EPSILON * 10
                  ) {
                    toast.error(`Scores must use increments of ${precision}`)
                    return
                  }
                  if (!navigator.onLine) {
                    setSaveState("offline")
                    return
                  }
                  setSaveState("saving")
                  mut.mutate({
                    orgId,
                    submissionId,
                    criterionId: c.id,
                    value,
                    comment,
                  })
                }}
              >
                <div>
                  <p className="text-sm font-medium">
                    {c.name}{" "}
                    <span className="font-normal text-muted-foreground">
                      (max {c.maxScore}, weight {c.weight})
                    </span>
                  </p>
                  {c.description ? (
                    <p className="text-xs text-muted-foreground">
                      {c.description}
                    </p>
                  ) : null}
                  <Input
                    name="comment"
                    placeholder="Comment (optional)"
                    className="mt-2"
                    value={criterionDrafts[c.id]?.comment ?? ""}
                    disabled={locked}
                    onChange={(event) =>
                      setCriterionDrafts((current) => ({
                        ...current,
                        [c.id]: {
                          score: current[c.id]?.score ?? "",
                          comment: event.target.value,
                        },
                      }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="sr-only">Score</Label>
                  <Input
                    name="value"
                    type="number"
                    step={c.precision}
                    min={c.minimumScore}
                    max={c.maxScore}
                    required
                    placeholder="Score"
                    value={criterionDrafts[c.id]?.score ?? ""}
                    disabled={locked}
                    onChange={(event) =>
                      setCriterionDrafts((current) => ({
                        ...current,
                        [c.id]: {
                          score: event.target.value,
                          comment: current[c.id]?.comment ?? "",
                        },
                      }))
                    }
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={mut.isPending || locked || saveState === "offline"}
                >
                  Save
                </Button>
              </form>
            </li>
          ))}
        </ul>
      ) : conflictConfirmed ? (
        <p className="rounded-lg border p-3 text-sm text-muted-foreground">
          No active rubric is available. Scoring is disabled until an organizer
          defines and activates one.
        </p>
      ) : null}
      {conflictConfirmed ? (
        <div className="space-y-3 rounded-lg border p-3">
          <Label htmlFor={`overall-${submissionId}`}>Overall comment</Label>
          <Textarea
            id={`overall-${submissionId}`}
            value={overallComment}
            onChange={(event) => setOverallComment(event.target.value)}
            rows={3}
            disabled={locked}
          />
          <Button
            disabled={
              criteria.length === 0 ||
              finalize.isPending ||
              saveState === "offline" ||
              locked
            }
            onClick={() => setFinalizeOpen(true)}
          >
            Finalize scorecard
          </Button>
        </div>
      ) : null}
      {!recused ? (
        <form
          className="space-y-2 rounded-lg border border-amber-500/40 p-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (!conflictReason.trim()) return
            conflict.mutate({
              orgId,
              challengeId,
              submissionId,
              reason: conflictReason.trim(),
            })
          }}
        >
          <Label htmlFor={`conflict-${submissionId}`}>
            Conflict or recusal reason
          </Label>
          <Textarea
            id={`conflict-${submissionId}`}
            value={conflictReason}
            onChange={(event) => setConflictReason(event.target.value)}
            required
          />
          <Button
            type="submit"
            variant="outline"
            disabled={conflict.isPending || !conflictReason.trim()}
          >
            Declare conflict
          </Button>
        </form>
      ) : null}
      <ConfirmDialog
        open={finalizeOpen}
        onOpenChange={setFinalizeOpen}
        title="Finalize this scorecard?"
        description="Finalization locks the scorecard. An organizer must explicitly reopen it before you can make further changes."
        confirmLabel="Finalize scorecard"
        loading={finalize.isPending}
        onConfirm={() => {
          setSaveState("saving")
          finalize.mutate({
            orgId,
            submissionId,
            overallComment: overallComment || null,
          })
        }}
      />
    </div>
  )
}
