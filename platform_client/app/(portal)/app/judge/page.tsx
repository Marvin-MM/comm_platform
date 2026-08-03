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
import {
  fetchMyWork,
  outstandingJudging,
  undeclaredConflicts,
} from "@/lib/work/my-work";

export const metadata = { title: "Judging" };

/**
 * The judge's own worklist, across every challenge they are assigned to (§15.4).
 *
 * Judging previously existed only at
 * `/app/orgs/[orgId]/challenges/[challengeId]/judge` — a judge working three challenges had to
 * remember three URLs and could not see how much was outstanding in total.
 *
 * Conflicts lead, because an undeclared conflict blocks the work behind it and is the one
 * thing a judge can resolve immediately.
 */
export default async function JudgePage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/app/judge");

  const work = await fetchMyWork();
  const assignments = work.judgingAssignments;
  const outstanding = outstandingJudging(assignments);
  const conflicts = undeclaredConflicts(assignments);
  const completed = assignments.filter((a) => a.status === "SUBMITTED");

  // Several assignments can share a challenge, and the judge's mental unit is the challenge.
  const byChallenge = new Map<
    string,
    { orgId: string; challengeId: string; title: string; count: number }
  >();
  for (const assignment of outstanding) {
    const existing = byChallenge.get(assignment.challengeId);
    if (existing) existing.count += 1;
    else
      byChallenge.set(assignment.challengeId, {
        orgId: assignment.orgId,
        challengeId: assignment.challengeId,
        title: assignment.challengeTitle,
        count: 1,
      });
  }

  return (
    <Page density="judge" width="wide" className="py-8">
      <PageSections>
        <PageHeader
          title="Judging"
          description={
            assignments.length === 0
              ? "You have no judging assignments."
              : `${outstanding.length} outstanding of ${assignments.length} assignments.`
          }
        />

        {conflicts.length > 0 && (
          <Surface tone="warning" className="space-y-2">
            <h2 className="font-heading text-card-title text-status-warning-foreground">
              Declare conflicts of interest
            </h2>
            <p className="text-supporting text-status-warning-foreground">
              {conflicts.length} assignment{conflicts.length === 1 ? "" : "s"} need
              {conflicts.length === 1 ? "s" : ""} a conflict declaration before you can score.
              Say whether you have a relationship with the entrant — it takes one click and it
              is recorded with the result.
            </p>
          </Surface>
        )}

        {assignments.length === 0 ? (
          <EmptyState
            title="No assignments"
            description="When an organizer assigns you to judge a challenge, it will appear here."
          />
        ) : (
          <>
            <Section
              title="To review"
              description={`${outstanding.length} outstanding`}
            >
              {byChallenge.size === 0 ? (
                <EmptyState
                  title="All caught up"
                  description="Every scorecard assigned to you has been submitted."
                />
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {[...byChallenge.values()].map((entry) => (
                    <li key={entry.challengeId}>
                      <Link
                        href={`/app/orgs/${entry.orgId}/challenges/${entry.challengeId}/judge`}
                        className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <Surface
                          elevation={1}
                          className="h-full space-y-2 transition-shadow hover:shadow-e2"
                        >
                          <p className="text-card-title font-medium">{entry.title}</p>
                          <p className="text-supporting text-muted-foreground">
                            {entry.count} submission{entry.count === 1 ? "" : "s"} to score
                          </p>
                        </Surface>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            {completed.length > 0 && (
              <Section title="Completed" description={`${completed.length} submitted`}>
                <ul className="divide-y rounded-xl border">
                  {completed.map((assignment) => (
                    <li
                      key={assignment.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-(--space-row-pad-y)"
                    >
                      <span className="text-supporting">{assignment.challengeTitle}</span>
                      <StatusBadge status={assignment.status} kind="scorecard" />
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </>
        )}
      </PageSections>
    </Page>
  );
}
