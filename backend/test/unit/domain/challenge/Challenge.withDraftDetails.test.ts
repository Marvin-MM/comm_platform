import { describe, expect, test } from "bun:test";
import { Challenge } from "../../../../src/domain/challenge/entities/Challenge";

describe("Challenge.withDraftDetails", () => {
  const base = Challenge.create({
    id: "c1",
    orgId: "o1",
    title: "Original",
    slug: "original",
    description: "desc",
          administrativeStatus: "DRAFT",
          timezone: "UTC",
          registrationMode: "OPEN",
          registrationApprovalRequired: false,
          scheduleVersion: 1,
          registrationOpensAt: null,
          registrationClosesAt: null,
          teamFormationOpensAt: null,
          teamFormationClosesAt: null,
          publishedAt: null,
          cancelledAt: null,
          archivedAt: null,
    visibility: "PUBLIC",
    startsAt: null,
    endsAt: null,
    submissionDeadline: null,
    tags: ["a"],
    allowMultipleTeams: false,
    resultsPublic: false,
    submissionsPublic: false,
    maxTeamSize: 5,
    version: 1,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
  });

  test("partial patch does not wipe title with undefined", () => {
    const at = new Date("2026-01-02T00:00:00Z");
    const next = base.withDraftDetails({ description: "updated only" }, at);
    expect(next.title).toBe("Original");
    expect(next.description).toBe("updated only");
    expect(next.version).toBe(2);
    expect(next.allowMultipleTeams).toBe(false);
  });

  test("applies explicit maxTeamSize", () => {
    const next = base.withDraftDetails({ maxTeamSize: 8 }, new Date());
    expect(next.maxTeamSize).toBe(8);
    expect(next.title).toBe("Original");
  });
});
