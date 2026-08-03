import { EmptyState } from "@/components/shared/empty-state"
import { ScoreCardForm } from "@/components/judging/score-card-form"
import { serverGraphql } from "@/lib/graphql/server-fetch"

type Props = {
  params: Promise<{ orgId: string; challengeId: string }>
}

export default async function JudgePage({ params }: Props) {
  const { orgId, challengeId } = await params

  const [subRes, assignRes] = await Promise.all([
    serverGraphql<{
      submissionsForChallenge: {
        edges: Array<{
          node: { id: string; title: string; teamId: string }
        }>
      }
    }>(
      `query Subs($orgId: ID!, $challengeId: ID!) {
        submissionsForChallenge(orgId: $orgId, challengeId: $challengeId, first: 100) {
          edges { node { id title teamId } }
        }
      }`,
      {
        variables: { orgId, challengeId },
        withCredentials: true,
        revalidate: false,
      }
    ),
    serverGraphql<{
      myJudgeAssignments: Array<{
        id: string
        submissionId: string | null
        conflictStatus: string
      }>
    }>(
      `query MyJudges($orgId: ID!, $challengeId: ID!) {
        myJudgeAssignments(orgId: $orgId, challengeId: $challengeId) {
          id submissionId conflictStatus
        }
      }`,
      {
        variables: { orgId, challengeId },
        withCredentials: true,
        revalidate: false,
      }
    ),
  ])

  const all =
    subRes.data?.submissionsForChallenge.edges.map((e) => e.node) ?? []
  const assignments = assignRes.data?.myJudgeAssignments ?? []
  const challengeWide = assignments.some((a) => !a.submissionId)
  const assignedIds = new Set(
    assignments.map((a) => a.submissionId).filter(Boolean) as string[]
  )

  const submissions =
    assignments.length === 0
      ? []
      : challengeWide
        ? all
        : all.filter((s) => assignedIds.has(s.id))

  return (
    <div className="density-judge space-y-6">
      <div>
        <h2 className="font-heading text-xl font-bold">Judging</h2>
        <p className="text-sm text-muted-foreground">
          Score assigned submissions against the challenge rubric. Backend
          enforces judge assignment.
        </p>
      </div>

      {submissions.length === 0 ? (
        <EmptyState
          title="No submissions in your queue"
          description={
            assignments.length === 0
              ? "You have no judge assignments for this challenge yet."
              : "No matching submissions for your assignments."
          }
        />
      ) : (
        <ul className="space-y-4">
          {submissions.map((s) => (
            <li key={s.id} className="rounded-xl border bg-card p-4">
              <p className="font-medium">{s.title}</p>
              <p className="font-mono text-xs text-muted-foreground">{s.id}</p>
              <div className="mt-4">
                <ScoreCardForm
                  orgId={orgId}
                  challengeId={challengeId}
                  submissionId={s.id}
                  conflictStatus={
                    assignments.find(
                      (assignment) => assignment.submissionId === s.id
                    )?.conflictStatus ??
                    assignments.find(
                      (assignment) => assignment.submissionId == null
                    )?.conflictStatus ??
                    "UNDECLARED"
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
