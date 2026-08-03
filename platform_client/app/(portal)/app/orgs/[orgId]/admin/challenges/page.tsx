import Link from "next/link";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { serverGraphql } from "@/lib/graphql/server-fetch";
import type { ChallengeNode } from "@/lib/graphql/public-queries";

type Props = { params: Promise<{ orgId: string }> };

export default async function AdminChallengesPage({ params }: Props) {
  const { orgId } = await params;
  const res = await serverGraphql<{
    orgChallenges: { edges: Array<{ node: ChallengeNode }> };
  }>(
    `query OrgChallenges($orgId: ID!) {
      orgChallenges(orgId: $orgId, first: 100) {
        edges {
          node {
            id title slug description administrativeStatus operationalPhase
            visibility timezone registrationMode registrationApprovalRequired
            registrationOpensAt registrationClosesAt teamFormationOpensAt
            teamFormationClosesAt startsAt submissionDeadline endsAt tags
            orgId allowMultipleTeams resultsPublic submissionsPublic
            maxTeamSize scheduleVersion version createdAt
          }
        }
      }
    }`,
    { variables: { orgId }, withCredentials: true, revalidate: false },
  );

  const rows = res.data?.orgChallenges.edges.map((e) => e.node) ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-xl font-bold">Challenges</h2>
        <Button asChild>
          <Link href={`/app/orgs/${orgId}/admin/challenges/new`}>
            New challenge
          </Link>
        </Button>
      </div>
      {rows.length === 0 ? (
        <EmptyState
          title="No challenges"
          description="Create a draft challenge, then publish when ready."
        />
      ) : (
        <ul className="space-y-2">
          {rows.map((c) => (
            <li
              key={c.id}
              className="flex flex-col gap-2 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">{c.title}</p>
                <StatusBadge
                  status={c.administrativeStatus}
                  kind="challenge"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link
                    href={`/app/orgs/${orgId}/admin/challenges/${c.id}/registrations`}
                  >
                    Registrations
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link
                    href={`/app/orgs/${orgId}/admin/challenges/${c.id}/edit`}
                  >
                    Edit
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link
                    href={`/app/orgs/${orgId}/admin/challenges/${c.id}/submissions`}
                  >
                    Submissions
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link
                    href={`/app/orgs/${orgId}/admin/challenges/${c.id}/results`}
                  >
                    Results
                  </Link>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
