import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  CalendarClock,
  Gavel,
  Megaphone,
  Rocket,
} from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  Page,
  PageHeader,
  PageSections,
  Section,
  Surface,
} from "@/components/design-system/layout";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/auth/session";
import { formatAbsolute, formatRelative, isUrgent } from "@/lib/dates/format";
import {
  draftSubmissions,
  fetchMyWork,
  needsAttentionRegistrations,
  outstandingJudging,
  undeclaredConflicts,
  upcomingDeadlines,
  type MyWork,
} from "@/lib/work/my-work";

export const metadata = { title: "My Work" };

/**
 * The default authenticated landing page, organised by urgency (§19).
 *
 * The rule that shapes this page: every item answers *what is happening*, *why it matters*
 * and *what to do next*. A dashboard that renders one card per data type — "3 registrations,
 * 2 teams, 1 submission" — makes the reader do the triage the page exists to do for them.
 *
 * So the order is Needs attention → Upcoming → Active participation → Judging →
 * Announcements, and any section with nothing in it is omitted rather than rendered empty. A
 * screen of empty sections reads as a broken page and buries the one section that does have
 * something in it.
 */
export default async function MyWorkPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/app");

  const work = await fetchMyWork();
  const now = new Date();

  const attention = buildNeedsAttention(work, now);
  const deadlines = upcomingDeadlines(work.deadlines, now).slice(0, 6);
  const judging = outstandingJudging(work.judgingAssignments);
  const announcements = work.announcements.slice(0, 5);
  const judgingChallenges = new Set(judging.map((a) => a.challengeId)).size;

  const nothingAtAll =
    attention.length === 0 &&
    deadlines.length === 0 &&
    work.registrations.length === 0 &&
    judging.length === 0 &&
    announcements.length === 0;

  return (
    <Page density="workspace" width="wide" className="py-8">
      <PageSections>
        <PageHeader
          title={`Welcome back, ${session.user.displayName.split(" ")[0] ?? ""}`}
          description={
            attention.length > 0
              ? `${attention.length} thing${attention.length === 1 ? "" : "s"} need your attention.`
              : "Nothing needs your attention right now."
          }
        />

        {nothingAtAll ? (
          <EmptyState
            icon={Rocket}
            title="Nothing on your plate yet"
            description="Register for a challenge and it will show up here with everything you need to do next."
            action={
              <Button asChild>
                <Link href="/app/discover">Discover challenges</Link>
              </Button>
            }
          />
        ) : (
          <>
            {attention.length > 0 && (
              <Section title="Needs attention" description="Blocked or waiting on you.">
                <ul className="grid gap-3 lg:grid-cols-2">
                  {attention.map((item) => (
                    <li key={item.key}>
                      <Surface tone={item.tone} className="flex h-full flex-col gap-2">
                        <div className="flex items-start gap-2">
                          <AlertTriangle
                            className="mt-0.5 size-4 shrink-0"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 space-y-1">
                            <p className="text-card-title font-medium">{item.what}</p>
                            <p className="text-supporting">{item.why}</p>
                          </div>
                        </div>
                        <div className="mt-auto">
                          <Button asChild size="sm" variant="outline">
                            <Link href={item.href}>{item.action}</Link>
                          </Button>
                        </div>
                      </Surface>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {deadlines.length > 0 && (
              <Section title="Upcoming" description="Soonest first.">
                <ul className="divide-y rounded-xl border">
                  {deadlines.map((deadline) => {
                    const urgent = isUrgent(deadline.at, now);
                    return (
                      <li
                        key={`${deadline.challengeId}-${deadline.label}`}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-(--space-row-pad-y)"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <CalendarClock
                            className="size-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <Link
                              href={`/app/orgs/${deadline.orgId}/challenges/${deadline.challengeId}`}
                              className="text-supporting font-medium underline-offset-4 hover:underline"
                            >
                              {deadline.challengeTitle}
                            </Link>
                            <p className="text-caption text-muted-foreground">
                              {deadline.label}
                            </p>
                          </div>
                        </div>
                        {/* Relative distance and absolute time together (§17.5): a countdown
                            alone cannot be written down or planned around. */}
                        <div className="text-right">
                          <p
                            className={
                              urgent
                                ? "text-caption font-medium text-status-warning-foreground"
                                : "text-caption text-muted-foreground"
                            }
                          >
                            {formatRelative(deadline.at, now)}
                          </p>
                          <p className="text-caption text-muted-foreground">
                            <time dateTime={deadline.at}>{formatAbsolute(deadline.at)}</time>
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Section>
            )}

            {work.registrations.length > 0 && (
              <Section
                title="Active participation"
                actions={
                  <Link
                    href="/app/participate"
                    className="text-supporting underline underline-offset-4"
                  >
                    See all
                  </Link>
                }
              >
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {work.registrations.slice(0, 6).map((registration) => {
                    const team = work.teams.find(
                      (t) => t.challengeId === registration.challengeId,
                    );
                    const submission = work.submissions.find(
                      (s) => s.challengeId === registration.challengeId,
                    );
                    return (
                      <li key={registration.id}>
                        <Link
                          href={`/app/orgs/${registration.orgId}/challenges/${registration.challengeId}`}
                          className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          <Surface
                            elevation={1}
                            className="h-full space-y-2 transition-shadow hover:shadow-e2"
                          >
                            <p className="text-card-title font-medium">
                              {registration.challengeTitle}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              <StatusBadge
                                status={registration.status}
                                kind="registration"
                              />
                              {submission && (
                                <StatusBadge status={submission.status} kind="submission" />
                              )}
                            </div>
                            <p className="text-caption text-muted-foreground">
                              {team ? `Team: ${team.name}` : "No team yet"}
                            </p>
                          </Surface>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </Section>
            )}

            {judging.length > 0 && (
              <Section
                title="Judging"
                actions={
                  <Link
                    href="/app/judge"
                    className="text-supporting underline underline-offset-4"
                  >
                    Open judging
                  </Link>
                }
              >
                <Surface className="flex flex-wrap items-center gap-3">
                  <Gavel className="size-4 text-muted-foreground" aria-hidden="true" />
                  <p className="text-supporting">
                    {judging.length} scorecard{judging.length === 1 ? "" : "s"} outstanding
                    across {judgingChallenges} challenge
                    {judgingChallenges === 1 ? "" : "s"}.
                  </p>
                </Surface>
              </Section>
            )}

            {announcements.length > 0 && (
              <Section title="Recent announcements">
                <ul className="divide-y rounded-xl border">
                  {announcements.map((announcement) => (
                    <li
                      key={announcement.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-(--space-row-pad-y)"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Megaphone
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <Link
                          href={
                            announcement.challengeId
                              ? `/app/orgs/${announcement.orgId}/challenges/${announcement.challengeId}`
                              : `/app/orgs/${announcement.orgId}/announcements`
                          }
                          className="truncate text-supporting underline-offset-4 hover:underline"
                        >
                          {announcement.title}
                        </Link>
                      </div>
                      <span className="text-caption text-muted-foreground">
                        {formatRelative(announcement.createdAt, now)}
                      </span>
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

type AttentionItem = {
  key: string;
  what: string;
  why: string;
  action: string;
  href: string;
  tone: "warning" | "danger" | "info";
};

/**
 * Derives the "needs attention" list.
 *
 * Only things the *user* can move belong here. A registration awaiting an organizer's decision
 * is not actionable by the applicant, so it lives under active participation — putting it here
 * would be an alert about someone else's inbox, and a list that alerts on things you cannot
 * act on is one people stop reading.
 */
function buildNeedsAttention(work: MyWork, now: Date): AttentionItem[] {
  const items: AttentionItem[] = [];

  for (const invitation of work.invitations) {
    const expiringSoon = isUrgent(invitation.expiresAt, now, 72);
    items.push({
      key: `invite-${invitation.id}`,
      what: `Team invitation: ${invitation.teamName}`,
      why: invitation.expiresAt
        ? `Expires ${formatRelative(invitation.expiresAt, now)}.`
        : "Waiting for your response.",
      action: "Respond",
      href: "/app/participate",
      tone: expiringSoon ? "danger" : "warning",
    });
  }

  for (const registration of needsAttentionRegistrations(work.registrations)) {
    const isDraft = registration.status === "DRAFT";
    items.push({
      key: `reg-${registration.id}`,
      what: registration.challengeTitle,
      why: isDraft
        ? "Your registration is started but not submitted."
        : `Registration ${registration.status.toLowerCase()}.`,
      action: isDraft ? "Finish registering" : "View",
      href: `/app/orgs/${registration.orgId}/challenges/${registration.challengeId}`,
      tone: registration.status === "REJECTED" ? "info" : "warning",
    });
  }

  for (const submission of draftSubmissions(work.submissions)) {
    const deadline = work.deadlines.find(
      (d) => d.challengeId === submission.challengeId,
    )?.submissionDeadline;
    items.push({
      key: `sub-${submission.id}`,
      what: submission.title,
      why:
        submission.status === "REOPENED"
          ? "An organizer reopened this submission for changes."
          : deadline
            ? `Draft — closes ${formatRelative(deadline, now)}.`
            : "Draft — not submitted.",
      action: "Continue submission",
      href: `/app/orgs/${submission.orgId}/challenges/${submission.challengeId}/submit`,
      tone: isUrgent(deadline, now) ? "danger" : "warning",
    });
  }

  const conflicts = undeclaredConflicts(work.judgingAssignments);
  if (conflicts.length > 0) {
    items.push({
      key: "judging-conflicts",
      what: `Declare conflicts on ${conflicts.length} assignment${conflicts.length === 1 ? "" : "s"}`,
      why: "You cannot score until you say whether you have a conflict of interest.",
      action: "Open judging",
      href: "/app/judge",
      tone: "warning",
    });
  }

  // Most urgent first, so the top of the list is always the thing closest to being lost.
  const order = { danger: 0, warning: 1, info: 2 } as const;
  return items.sort((a, b) => order[a.tone] - order[b.tone]);
}
