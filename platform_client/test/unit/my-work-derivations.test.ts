import { describe, expect, it } from "vitest";
import {
  draftSubmissions,
  hasJudgingWork,
  needsAttentionRegistrations,
  outstandingJudging,
  undeclaredConflicts,
  upcomingDeadlines,
} from "@/lib/work/derivations";

const NOW = new Date("2026-08-01T12:00:00Z");

const registration = (status: string) => ({
  id: status,
  orgId: "o",
  challengeId: "c",
  challengeTitle: "t",
  status,
  updatedAt: NOW.toISOString(),
});

const assignment = (status: string, conflictStatus: string) => ({
  id: `${status}-${conflictStatus}`,
  orgId: "o",
  challengeId: "c",
  challengeTitle: "t",
  submissionId: null,
  status,
  conflictStatus,
});

/**
 * The dashboard's triage rules (§19).
 *
 * The point of "needs attention" is that everything in it is something the *user* can move.
 * A list that alerts on things you cannot act on is one people stop reading, so these tests
 * pin the exclusions as firmly as the inclusions.
 */
describe("my work derivations", () => {
  it("flags registrations the user can still act on", () => {
    const flagged = needsAttentionRegistrations([
      registration("DRAFT"),
      registration("WAITLISTED"),
      registration("REJECTED"),
    ]).map((r) => r.status);
    expect(flagged).toEqual(["DRAFT", "WAITLISTED", "REJECTED"]);
  });

  it("does not flag registrations that are waiting on an organizer", () => {
    // Nothing the applicant does moves SUBMITTED or UNDER_REVIEW along. Alerting on them
    // would be an alert about someone else's inbox.
    expect(
      needsAttentionRegistrations([
        registration("SUBMITTED"),
        registration("UNDER_REVIEW"),
        registration("APPROVED"),
        registration("WITHDRAWN"),
      ]),
    ).toEqual([]);
  });

  it("treats a reopened submission as work, like a draft", () => {
    const submissions = [
      { status: "DRAFT" },
      { status: "REOPENED" },
      { status: "SUBMITTED" },
      { status: "WITHDRAWN" },
    ].map((s, i) => ({
      id: String(i),
      orgId: "o",
      challengeId: "c",
      teamId: "tm",
      title: "s",
      revisionNumber: 1,
      submittedAt: null,
      ...s,
    }));
    expect(draftSubmissions(submissions).map((s) => s.status)).toEqual([
      "DRAFT",
      "REOPENED",
    ]);
  });

  it("excludes submitted and conflicted assignments from outstanding judging", () => {
    const outstanding = outstandingJudging([
      assignment("ASSIGNED", "NOT_DECLARED"),
      assignment("SUBMITTED", "CONFIRMED"),
      // A declared conflict removes the judge from that work; it is not outstanding.
      assignment("ASSIGNED", "DECLARED"),
    ]);
    expect(outstanding).toHaveLength(1);
  });

  it("identifies assignments blocked on a conflict declaration", () => {
    expect(
      undeclaredConflicts([
        assignment("ASSIGNED", "NOT_DECLARED"),
        assignment("ASSIGNED", "CONFIRMED"),
      ]),
    ).toHaveLength(1);
  });

  it("shows the Judge area only when there is judging work", () => {
    // §15.4 — an always-present empty area teaches people to ignore that part of the nav.
    expect(hasJudgingWork({ judgingAssignments: [] })).toBe(false);
    expect(
      hasJudgingWork({ judgingAssignments: [assignment("ASSIGNED", "CONFIRMED")] }),
    ).toBe(true);
  });

  it("drops past deadlines and orders the rest soonest first", () => {
    const rows = upcomingDeadlines(
      [
        {
          challengeId: "c1",
          orgId: "o",
          challengeTitle: "One",
          registrationClosesAt: "2026-07-01T12:00:00Z", // past
          submissionDeadline: "2026-08-20T12:00:00Z",
          endsAt: "2026-08-05T12:00:00Z",
          scheduleVersion: 1,
        },
      ],
      NOW,
    );

    // An "upcoming" list that leads with something that closed last month trains people to
    // stop reading it.
    expect(rows.map((r) => r.label)).toEqual(["Challenge ends", "Submissions close"]);
  });

  it("ignores unset deadlines entirely", () => {
    expect(
      upcomingDeadlines(
        [
          {
            challengeId: "c",
            orgId: "o",
            challengeTitle: "t",
            registrationClosesAt: null,
            submissionDeadline: null,
            endsAt: null,
            scheduleVersion: 1,
          },
        ],
        NOW,
      ),
    ).toEqual([]);
  });
});
