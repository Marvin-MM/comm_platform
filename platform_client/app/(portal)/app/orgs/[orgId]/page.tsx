import Link from "next/link";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { serverGraphql } from "@/lib/graphql/server-fetch";
import type { ChallengeNode } from "@/lib/graphql/public-queries";
import { LeaveOrganization } from "@/components/organizations/leave-organization";

type Props = { params: Promise<{ orgId: string }> };

export default async function OrgHomePage({ params }: Props) {
  const { orgId } = await params;

  const [chRes, annRes] = await Promise.all([
    serverGraphql<{
      orgChallenges: {
        edges: Array<{ node: ChallengeNode }>;
      };
    }>(
      `query OrgChallenges($orgId: ID!) {
        orgChallenges(orgId: $orgId, first: 50) {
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
    ),
    serverGraphql<{
      announcements: {
        edges: Array<{
          node: { id: string; title: string; body: string; createdAt: string };
        }>;
      };
    }>(
      `query Announcements($orgId: ID!) {
        announcements(orgId: $orgId, first: 5) {
          edges { node { id title body createdAt } }
        }
      }`,
      { variables: { orgId }, withCredentials: true, revalidate: false },
    ),
  ]);

  const challenges = chRes.data?.orgChallenges.edges.map((e) => e.node) ?? [];
  const announcements =
    annRes.data?.announcements.edges.map((e) => e.node) ?? [];

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_300px]">
      <section>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-semibold">Challenges</h2>
        </div>
        {challenges.length === 0 ? (
          <EmptyState
            className="mt-4"
            title="No challenges yet"
            description="Admins can create and publish challenges for this organization."
          />
        ) : (
          <ul className="mt-4 space-y-3">
            {challenges.map((c) => (
              <li
                key={c.id}
                className="flex flex-col gap-2 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{c.title}</p>
                    <StatusBadge status={c.operationalPhase} kind="challenge" />
                    <span className="text-xs text-muted-foreground">
                      {c.visibility}
                    </span>
                  </div>
                  {c.description ? (
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                      {c.description}
                    </p>
                  ) : null}
                </div>
                <Button asChild size="sm">
                  <Link href={`/app/orgs/${orgId}/challenges/${c.id}`}>
                    Open
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <aside>
        <h2 className="font-heading text-lg font-semibold">Announcements</h2>
        {announcements.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No announcements.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {announcements.map((a) => (
              <li key={a.id} className="rounded-lg border bg-card p-3">
                <p className="font-medium text-sm">{a.title}</p>
                <p className="mt-1 line-clamp-3 text-xs text-muted-foreground">
                  {a.body}
                </p>
              </li>
            ))}
          </ul>
        )}
        <Button asChild variant="link" className="mt-2 px-0">
          <Link href={`/app/orgs/${orgId}/announcements`}>View all</Link>
        </Button>
        <div className="mt-8 border-t pt-4">
          <LeaveOrganization orgId={orgId} />
        </div>
      </aside>
    </div>
  );
}
