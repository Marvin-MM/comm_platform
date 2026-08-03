import Link from "next/link";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  Page,
  PageHeader,
  PageSections,
  Section,
  Surface,
} from "@/components/design-system/layout";
import { getSession } from "@/lib/auth/session";
import { fetchMyWork } from "@/lib/work/my-work";
import { formatRelative } from "@/lib/dates/format";

export const metadata = { title: "Participate" };

/**
 * Everything the signed-in person is taking part in, across every organization (§15.3).
 *
 * This area did not exist. `myWork` already returned registrations, teams and submissions, but
 * they were only rendered as read-only rows on the dashboard — there was no "my registrations"
 * or "my teams" list anywhere, and every link jumped straight into an organization workspace,
 * so a participant in three organizations had no single place to see their own commitments.
 *
 * Grouped by kind rather than by organization on purpose: a participant thinks "where is my
 * submission", not "which tenant was that under".
 */
export default async function ParticipatePage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/app/participate");

  const work = await fetchMyWork();

  return (
    <Page density="workspace" width="wide" className="py-8">
      <PageSections>
        <PageHeader
          title="Participate"
          description="Your registrations, teams and submissions across every organization."
        />

        <Section
          title="Registrations"
          description={`${work.registrations.length} total`}
        >
          {work.registrations.length === 0 ? (
            <EmptyState
              title="No registrations yet"
              description="Find a challenge and register to get started."
              action={
                <Link
                  href="/app/discover"
                  className="text-supporting underline underline-offset-4"
                >
                  Discover challenges
                </Link>
              }
            />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {work.registrations.map((registration) => (
                <li key={registration.id}>
                  <Link
                    href={`/app/orgs/${registration.orgId}/challenges/${registration.challengeId}`}
                    className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <Surface elevation={1} className="h-full space-y-2 transition-shadow hover:shadow-e2">
                      <p className="text-card-title font-medium">
                        {registration.challengeTitle}
                      </p>
                      <StatusBadge status={registration.status} kind="registration" />
                      <p className="text-caption text-muted-foreground">
                        Updated {formatRelative(registration.updatedAt)}
                      </p>
                    </Surface>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Teams" description={`${work.teams.length} total`}>
          {work.teams.length === 0 ? (
            <EmptyState
              title="You are not on a team"
              description="Once you register for a challenge you can create or join one."
            />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {work.teams.map((team) => (
                <li key={team.id}>
                  <Link
                    href={`/app/orgs/${team.orgId}/challenges/${team.challengeId}/teams/${team.id}`}
                    className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <Surface elevation={1} className="h-full space-y-2 transition-shadow hover:shadow-e2">
                      <p className="text-card-title font-medium">{team.name}</p>
                      <p className="text-caption text-muted-foreground">
                        {team.challengeTitle}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge status={team.status} kind="team" />
                        <StatusBadge status={team.role} kind="generic" />
                      </div>
                    </Surface>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section
          title="Submissions"
          description={`${work.submissions.length} total`}
        >
          {work.submissions.length === 0 ? (
            <EmptyState
              title="No submissions yet"
              description="Your team's entries will appear here once you start one."
            />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {work.submissions.map((submission) => (
                <li key={submission.id}>
                  <Link
                    href={`/app/orgs/${submission.orgId}/challenges/${submission.challengeId}/submit`}
                    className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <Surface elevation={1} className="h-full space-y-2 transition-shadow hover:shadow-e2">
                      <p className="text-card-title font-medium">{submission.title}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={submission.status} kind="submission" />
                        <span className="text-caption text-muted-foreground">
                          Revision {submission.revisionNumber}
                        </span>
                      </div>
                      <p className="text-caption text-muted-foreground">
                        {submission.submittedAt
                          ? `Submitted ${formatRelative(submission.submittedAt)}`
                          : "Not submitted"}
                      </p>
                    </Surface>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </PageSections>
    </Page>
  );
}
