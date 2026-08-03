import { SubmissionForm } from "@/components/submissions/submission-form"
import { serverGraphql } from "@/lib/graphql/server-fetch"
import type { ChallengeNode } from "@/lib/graphql/public-queries"
import Link from "next/link"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"

type Props = {
  params: Promise<{ orgId: string; challengeId: string }>
  searchParams: Promise<{ teamId?: string | string[] }>
}

export default async function SubmitPage({ params, searchParams }: Props) {
  const { orgId, challengeId } = await params
  const requestedTeamId = (await searchParams).teamId

  const [res, workRes] = await Promise.all([
    serverGraphql<{ challenge: ChallengeNode | null }>(
      `query Challenge($id: ID!) {
      challenge(id: $id) {
        id orgId administrativeStatus operationalPhase submissionDeadline
      }
    }`,
      {
        variables: { id: challengeId },
        withCredentials: true,
        revalidate: false,
      }
    ),
    serverGraphql<{
      myWork: {
        teams: Array<{
          id: string
          orgId: string
          challengeId: string
          name: string
          status: string
        }>
      }
    }>(
      `query SubmissionTeams { myWork { teams { id orgId challengeId name status } } }`,
      { withCredentials: true, revalidate: false }
    ),
  ])

  const challenge = res.data?.challenge
  const pastDeadline =
    challenge?.submissionDeadline != null &&
    new Date(challenge.submissionDeadline) <= new Date()
  const notOpen = challenge?.operationalPhase !== "SUBMISSIONS_OPEN"
  const disabledReason = notOpen
    ? `Challenge phase is ${challenge?.operationalPhase ?? "unknown"} — submissions are not open.`
    : pastDeadline
      ? "Submission deadline has passed."
      : null
  const eligibleTeams = (workRes.data?.myWork.teams ?? []).filter(
    (team) => team.orgId === orgId && team.challengeId === challengeId
  )
  const teamId =
    typeof requestedTeamId === "string" &&
    eligibleTeams.some((team) => team.id === requestedTeamId)
      ? requestedTeamId
      : eligibleTeams.length === 1
        ? eligibleTeams[0]!.id
        : null

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div>
        <h2 className="font-heading text-xl font-bold">Submit project</h2>
        <p className="text-sm text-muted-foreground">
          Requires team membership. One submission per team per challenge.
        </p>
      </div>
      {!teamId ? (
        <EmptyState
          title={
            eligibleTeams.length === 0 ? "No eligible team" : "Choose a team"
          }
          description={
            eligibleTeams.length === 0
              ? "An active team for this challenge is required before a submission can be created."
              : "Each team has one authoritative submission workspace."
          }
          action={
            eligibleTeams.length === 0 ? (
              <Button asChild>
                <Link
                  href={`/app/orgs/${orgId}/challenges/${challengeId}/teams`}
                >
                  Open teams
                </Link>
              </Button>
            ) : (
              <div className="flex flex-wrap justify-center gap-2">
                {eligibleTeams.map((team) => (
                  <Button key={team.id} asChild variant="outline">
                    <Link href={`?teamId=${encodeURIComponent(team.id)}`}>
                      {team.name}
                    </Link>
                  </Button>
                ))}
              </div>
            )
          }
        />
      ) : (
        <SubmissionForm
          orgId={orgId}
          challengeId={challengeId}
          teamId={teamId}
          disabledReason={disabledReason}
        />
      )}
    </div>
  )
}
