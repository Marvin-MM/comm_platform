"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { mapGraphqlError } from "@/lib/backend/errors"
import {
  useChallengeTracksQuery,
  useCreateSubmissionMutation,
  useFinalizeSubmissionMutation,
  useUpdateSubmissionMutation,
} from "@/lib/graphql/generated/hooks"
import { queryKeys } from "@/lib/graphql/query-keys"
import { createSubmissionSchema } from "@/lib/validation/domain"
import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { IntentUploadGallery } from "@/components/media/intent-upload-gallery"
import { useState } from "react"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { ErrorState } from "@/components/shared/error-state"
import { SubmissionReceiptPanel } from "@/components/submissions/submission-receipt-panel"
import { useTeamSubmissionQuery } from "@/lib/graphql/generated/hooks"

type ExistingSubmission = {
  id: string
  teamId: string
  trackId?: string | null
  title: string
  summary?: string | null
  techStack: string[]
  repoUrl?: string | null
  deckUrl?: string | null
  demoVideoUrl?: string | null
  status: string
  currentRevisionNumber: number
  locked: boolean
}

export function SubmissionForm({
  orgId,
  challengeId,
  teamId,
  disabledReason,
}: {
  orgId: string
  challengeId: string
  teamId: string
  disabledReason: string | null
}) {
  const existing = useTeamSubmissionQuery(
    { orgId, teamId },
    { queryKey: queryKeys.teamSubmission(orgId, teamId) }
  )

  if (existing.isLoading) {
    return (
      <p className="rounded-xl border p-4 text-sm" role="status">
        Loading the team submission…
      </p>
    )
  }
  if (existing.isError) {
    return (
      <ErrorState
        title="Submission unavailable"
        message={mapGraphqlError(existing.error)}
        onRetry={() => existing.refetch()}
      />
    )
  }

  return (
    <SubmissionEditor
      key={existing.data?.teamSubmission?.id ?? `new-${teamId}`}
      orgId={orgId}
      challengeId={challengeId}
      teamId={teamId}
      disabledReason={disabledReason}
      initialSubmission={existing.data?.teamSubmission ?? null}
    />
  )
}

function SubmissionEditor({
  orgId,
  challengeId,
  teamId,
  disabledReason,
  initialSubmission,
}: {
  orgId: string
  challengeId: string
  teamId: string
  disabledReason: string | null
  initialSubmission: ExistingSubmission | null
}) {
  const router = useRouter()
  const qc = useQueryClient()
  const [createdId, setCreatedId] = useState<string | null>(
    initialSubmission?.id ?? null
  )
  const [saveState, setSaveState] = useState<
    "unsaved" | "saving" | "saved" | "failed"
  >(initialSubmission ? "saved" : "unsaved")
  const [finalizeOpen, setFinalizeOpen] = useState(false)

  const tracks = useChallengeTracksQuery(
    { orgId, challengeId },
    { queryKey: queryKeys.challengeTracks(orgId, challengeId) }
  )

  const [receipt, setReceipt] = useState<{
    revisionId: string
    submissionId: string
    revisionNumber: number
    status: string
    submittedAt: string
    submittedByUserId: string
    submissionType: string
    snapshot: unknown
    rosterSnapshot: unknown
    reason?: string | null
  } | null>(null)

  const mut = useCreateSubmissionMutation({
    onSuccess: async (data) => {
      await qc.invalidateQueries({
        queryKey: queryKeys.submissions(orgId, challengeId),
      })
      await qc.invalidateQueries({
        queryKey: queryKeys.teamSubmission(orgId, teamId),
      })
      setCreatedId(data.createSubmission.id)
      setSaveState("saved")
      toast.success("Draft submission created — attach media, then finalize")
    },
    onError: (err: unknown) => {
      setSaveState("failed")
      toast.error(mapGraphqlError(err))
    },
  })
  const update = useUpdateSubmissionMutation({
    onSuccess: async () => {
      setSaveState("saved")
      await qc.invalidateQueries({
        queryKey: queryKeys.submissions(orgId, challengeId),
      })
      await qc.invalidateQueries({
        queryKey: queryKeys.teamSubmission(orgId, teamId),
      })
      toast.success("Draft saved on the server")
    },
    onError: (error: unknown) => {
      setSaveState("failed")
      toast.error(mapGraphqlError(error))
    },
  })

  const finalize = useFinalizeSubmissionMutation({
    onSuccess: async (data) => {
      setReceipt(data.finalizeSubmission)
      setFinalizeOpen(false)
      await qc.invalidateQueries({
        queryKey: queryKeys.submissions(orgId, challengeId),
      })
      await qc.invalidateQueries({
        queryKey: queryKeys.teamSubmission(orgId, teamId),
      })
      toast.success("Submission finalized")
    },
    onError: (err: unknown) => toast.error(mapGraphqlError(err)),
  })

  if (disabledReason && !initialSubmission) {
    return (
      <div
        className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm"
        role="status"
      >
        {disabledReason}
      </div>
    )
  }

  const editable =
    !initialSubmission ||
    ((initialSubmission.status === "DRAFT" ||
      initialSubmission.status === "REOPENED") &&
      !initialSubmission.locked)

  return (
    <div className="space-y-6">
      <form
        className="space-y-4 rounded-xl border bg-card p-6"
        onSubmit={(e) => {
          e.preventDefault()
          const fd = new FormData(e.currentTarget)
          const title = String(fd.get("title") ?? "")
          const summary = String(fd.get("summary") ?? "") || null
          const techStack = String(fd.get("techStack") ?? "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
          const repoUrl = String(fd.get("repoUrl") ?? "") || null
          const deckUrl = String(fd.get("deckUrl") ?? "") || null
          const demoVideoUrl = String(fd.get("demoVideoUrl") ?? "") || null
          const trackId = String(fd.get("trackId") ?? "") || null

          const parsed = createSubmissionSchema.safeParse({
            title,
            summary,
            techStack,
            repoUrl: repoUrl ?? "",
            deckUrl: deckUrl ?? "",
            demoVideoUrl: demoVideoUrl ?? "",
          })
          if (!parsed.success) {
            toast.error(parsed.error.issues[0]?.message ?? "Invalid form")
            return
          }
          const submission = {
            orgId,
            title: parsed.data.title,
            summary: parsed.data.summary,
            techStack: parsed.data.techStack,
            repoUrl: parsed.data.repoUrl || null,
            deckUrl: parsed.data.deckUrl || null,
            demoVideoUrl: parsed.data.demoVideoUrl || null,
            trackId,
          }
          setSaveState("saving")
          if (createdId) {
            update.mutate({
              ...submission,
              submissionId: createdId,
            })
          } else {
            mut.mutate({ ...submission, teamId })
          }
        }}
      >
        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          Team workspace <code className="font-mono">{teamId}</code>
          {initialSubmission
            ? ` · ${initialSubmission.status.toLowerCase()} · revision ${initialSubmission.currentRevisionNumber}`
            : " · no draft created yet"}
        </p>
        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            name="title"
            required
            minLength={2}
            defaultValue={initialSubmission?.title}
            disabled={!editable}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="summary">Summary</Label>
          <Textarea
            id="summary"
            name="summary"
            rows={4}
            defaultValue={initialSubmission?.summary ?? ""}
            disabled={!editable}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="techStack">Tech stack (comma-separated)</Label>
          <Input
            id="techStack"
            name="techStack"
            placeholder="Next.js, GraphQL"
            defaultValue={initialSubmission?.techStack.join(", ")}
            disabled={!editable}
          />
        </div>
        {(tracks.data?.challengeTracks.length ?? 0) > 0 ? (
          <div className="space-y-2">
            <Label htmlFor="trackId">Track</Label>
            <select
              id="trackId"
              name="trackId"
              className="flex h-9 w-full rounded-md border bg-transparent px-3 text-sm"
              defaultValue={initialSubmission?.trackId ?? ""}
              disabled={!editable}
            >
              <option value="">No track</option>
              {tracks.data!.challengeTracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="repoUrl">Repository URL</Label>
          <Input
            id="repoUrl"
            name="repoUrl"
            type="url"
            defaultValue={initialSubmission?.repoUrl ?? ""}
            disabled={!editable}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="deckUrl">Deck URL</Label>
          <Input
            id="deckUrl"
            name="deckUrl"
            type="url"
            defaultValue={initialSubmission?.deckUrl ?? ""}
            disabled={!editable}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="demoVideoUrl">Demo video URL</Label>
          <Input
            id="demoVideoUrl"
            name="demoVideoUrl"
            type="url"
            defaultValue={initialSubmission?.demoVideoUrl ?? ""}
            disabled={!editable}
          />
        </div>
        <p className="text-xs text-muted-foreground" role="status">
          {saveState === "saving"
            ? "Saving draft…"
            : saveState === "saved"
              ? "Draft saved on the server"
              : saveState === "failed"
                ? "Save failed — review and retry"
                : "Draft has not been saved"}
        </p>
        <Button
          type="submit"
          disabled={mut.isPending || update.isPending || !editable}
        >
          {mut.isPending || update.isPending
            ? "Saving…"
            : createdId
              ? "Save draft"
              : "Create server draft"}
        </Button>
      </form>

      {createdId ? (
        <div className="space-y-4 rounded-xl border bg-card p-6">
          <p className="text-sm">
            Draft submission{" "}
            <code className="font-mono text-xs">{createdId}</code>. Upload via
            signed intent, wait for READY, then finalize for an immutable
            revision receipt.
          </p>
          {editable ? (
            <IntentUploadGallery orgId={orgId} submissionId={createdId} />
          ) : null}
          {receipt ? (
            <div
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm"
              role="status"
            >
              <p className="font-semibold">Submission receipt</p>
              <p>
                Revision {receipt.revisionNumber} · status {receipt.status}
              </p>
              <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Receipt ID</dt>
                  <dd className="font-mono break-all">{receipt.revisionId}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Submitted</dt>
                  <dd>{new Date(receipt.submittedAt).toLocaleString()}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Submitted by</dt>
                  <dd className="font-mono break-all">
                    {receipt.submittedByUserId}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Submission type</dt>
                  <dd>{receipt.submissionType}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Roster captured</dt>
                  <dd>{describeRoster(receipt.rosterSnapshot)}</dd>
                </div>
              </dl>
            </div>
          ) : editable ? (
            <Button
              type="button"
              disabled={finalize.isPending}
              onClick={() => setFinalizeOpen(true)}
            >
              {finalize.isPending
                ? "Finalizing…"
                : "Review & finalize submission"}
            </Button>
          ) : initialSubmission &&
            initialSubmission.currentRevisionNumber > 0 ? (
            <SubmissionReceiptPanel
              orgId={orgId}
              submissionId={initialSubmission.id}
              revisionNumber={initialSubmission.currentRevisionNumber}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              This submission is not editable in its current state.
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              router.push(`/app/orgs/${orgId}/challenges/${challengeId}`)
            }
          >
            Back to challenge
          </Button>
          <ConfirmDialog
            open={finalizeOpen}
            onOpenChange={setFinalizeOpen}
            title="Finalize this submission?"
            description="The backend will create an immutable revision and lock editing according to challenge policy. Confirm that required fields and verified media are complete."
            confirmLabel="Finalize submission"
            loading={finalize.isPending}
            onConfirm={() =>
              finalize.mutate({
                orgId,
                submissionId: createdId,
                reason: null,
              })
            }
          />
        </div>
      ) : null}
    </div>
  )
}

function describeRoster(value: unknown) {
  if (Array.isArray(value)) {
    return `${value.length} member${value.length === 1 ? "" : "s"}`
  }
  if (value && typeof value === "object") {
    const members = Reflect.get(value, "members")
    if (Array.isArray(members)) {
      return `${members.length} member${members.length === 1 ? "" : "s"}`
    }
  }
  return "Immutable snapshot stored"
}
