/**
 * Pure derivations over the `myWork` aggregate.
 *
 * Deliberately separate from `my-work.ts`, which carries `server-only` because it touches the
 * server executor. These are decisions over plain data — what counts as needing attention,
 * what is still outstanding — and they are the part most worth testing, so they must not be
 * locked behind a server-only boundary.
 */
import type {
  MyWork,
  MyWorkDeadline,
  MyWorkJudgingAssignment,
  MyWorkRegistration,
  MyWorkSubmission,
} from "./my-work-types";

/**
 * Whether the Judge area should exist for this user (§15.4).
 *
 * "Do not render empty navigation sections for users without the capability" — so the nav
 * entry is decided by whether there is anything in it, not by a role. A judge with no live
 * assignments has nothing to do there, and an empty section is a dead end that teaches people
 * to ignore that part of the nav.
 */
export function hasJudgingWork(work: Pick<MyWork, "judgingAssignments">): boolean {
  return work.judgingAssignments.length > 0;
}

/** Registrations that still need something from the user before they count as done. */
export function needsAttentionRegistrations(
  registrations: ReadonlyArray<MyWorkRegistration>,
): MyWorkRegistration[] {
  // DRAFT is started-but-unsubmitted; WAITLISTED and REJECTED are decisions the person should
  // see rather than discover. SUBMITTED and UNDER_REVIEW are waiting on the organizer, so they
  // belong under "active", not "needs attention" — nothing the user does moves them.
  return registrations.filter((registration) =>
    ["DRAFT", "WAITLISTED", "REJECTED"].includes(registration.status),
  );
}

/** Submissions still in a state the team has to act on. */
export function draftSubmissions(
  submissions: ReadonlyArray<MyWorkSubmission>,
): MyWorkSubmission[] {
  return submissions.filter((submission) =>
    ["DRAFT", "REOPENED"].includes(submission.status),
  );
}

/** Scorecards a judge has not finished. */
export function outstandingJudging(
  assignments: ReadonlyArray<MyWorkJudgingAssignment>,
): MyWorkJudgingAssignment[] {
  return assignments.filter(
    (assignment) =>
      assignment.status !== "SUBMITTED" && assignment.conflictStatus !== "DECLARED",
  );
}

/** Assignments where the judge has not yet said whether they have a conflict. */
export function undeclaredConflicts(
  assignments: ReadonlyArray<MyWorkJudgingAssignment>,
): MyWorkJudgingAssignment[] {
  return assignments.filter(
    (assignment) => assignment.conflictStatus === "NOT_DECLARED",
  );
}

/**
 * Deadlines worth surfacing, soonest first.
 *
 * Past deadlines are dropped: an "upcoming" list that leads with something that closed last
 * month trains people to stop reading it.
 */
export function upcomingDeadlines(
  deadlines: ReadonlyArray<MyWorkDeadline>,
  now: Date = new Date(),
): Array<{
  challengeId: string;
  orgId: string;
  challengeTitle: string;
  label: string;
  at: string;
}> {
  const rows: Array<{
    challengeId: string;
    orgId: string;
    challengeTitle: string;
    label: string;
    at: string;
  }> = [];

  for (const deadline of deadlines) {
    const candidates: Array<[string, string | null]> = [
      ["Registration closes", deadline.registrationClosesAt],
      ["Submissions close", deadline.submissionDeadline],
      ["Challenge ends", deadline.endsAt],
    ];
    for (const [label, at] of candidates) {
      if (!at) continue;
      if (new Date(at).getTime() <= now.getTime()) continue;
      rows.push({
        challengeId: deadline.challengeId,
        orgId: deadline.orgId,
        challengeTitle: deadline.challengeTitle,
        label,
        at,
      });
    }
  }

  return rows.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}
