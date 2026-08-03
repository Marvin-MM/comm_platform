import Link from "next/link"
import { Button } from "@/components/ui/button"
import { LeaveTeamButton } from "@/components/teams/leave-team-button"
import { TeamManagement } from "@/components/teams/team-management"

type Props = {
  params: Promise<{ orgId: string; challengeId: string; teamId: string }>
}

export default async function TeamDetailPage({ params }: Props) {
  const { orgId, challengeId, teamId } = await params

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-xl font-bold">Team</h2>
        <p className="font-mono text-sm text-muted-foreground">{teamId}</p>
      </div>
      <TeamManagement orgId={orgId} challengeId={challengeId} teamId={teamId} />
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link
            href={`/app/orgs/${orgId}/challenges/${challengeId}/submit?teamId=${encodeURIComponent(teamId)}`}
          >
            Go to submission
          </Link>
        </Button>
        <LeaveTeamButton
          orgId={orgId}
          teamId={teamId}
          challengeId={challengeId}
        />
        <Button asChild variant="outline">
          <Link href={`/app/orgs/${orgId}/challenges/${challengeId}/teams`}>
            Back to teams
          </Link>
        </Button>
      </div>
    </div>
  )
}
