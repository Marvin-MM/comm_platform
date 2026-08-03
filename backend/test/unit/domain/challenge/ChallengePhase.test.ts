import { describe, expect, test } from "bun:test";
import {
  deriveOperationalPhase,
  phaseAllowsRegistration,
  phaseAllowsSubmissions,
} from "../../../../src/domain/challenge/entities/ChallengePhase";

describe("deriveOperationalPhase", () => {
  const base = {
    administrativeStatus: "PUBLISHED" as const,
    registrationOpensAt: new Date("2026-06-01T00:00:00Z"),
    registrationClosesAt: new Date("2026-06-10T00:00:00Z"),
    teamFormationOpensAt: null as Date | null,
    teamFormationClosesAt: null as Date | null,
    startsAt: new Date("2026-06-05T00:00:00Z"),
    submissionDeadline: new Date("2026-06-20T00:00:00Z"),
    endsAt: new Date("2026-06-30T00:00:00Z"),
    resultsPublic: false,
  };

  test("DRAFT admin status", () => {
    expect(
      deriveOperationalPhase(
        { ...base, administrativeStatus: "DRAFT" },
        new Date("2026-06-06T00:00:00Z"),
      ),
    ).toBe("DRAFT");
  });

  test("upcoming before registration", () => {
    expect(
      deriveOperationalPhase(base, new Date("2026-05-01T00:00:00Z")),
    ).toBe("UPCOMING");
  });

  test("registration open", () => {
    expect(
      deriveOperationalPhase(base, new Date("2026-06-02T00:00:00Z")),
    ).toBe("REGISTRATION_OPEN");
    expect(
      phaseAllowsRegistration(
        deriveOperationalPhase(base, new Date("2026-06-02T00:00:00Z")),
      ),
    ).toBe(true);
  });

  test("submissions open", () => {
    const phase = deriveOperationalPhase(
      base,
      new Date("2026-06-12T00:00:00Z"),
    );
    expect(phase).toBe("SUBMISSIONS_OPEN");
    expect(phaseAllowsSubmissions(phase)).toBe(true);
  });

  test("legacy schedule closes registration when submissions start", () => {
    const phase = deriveOperationalPhase(
      {
        ...base,
        registrationOpensAt: null,
        registrationClosesAt: null,
      },
      new Date("2026-06-06T00:00:00Z"),
    );
    expect(phase).toBe("SUBMISSIONS_OPEN");
    expect(phaseAllowsSubmissions(phase)).toBe(true);
  });

  test("judging after deadline", () => {
    expect(
      deriveOperationalPhase(base, new Date("2026-06-22T00:00:00Z")),
    ).toBe("JUDGING");
  });

  test("awaiting results after end", () => {
    expect(
      deriveOperationalPhase(base, new Date("2026-07-01T00:00:00Z")),
    ).toBe("AWAITING_RESULTS");
  });

  test("results published when flag set", () => {
    expect(
      deriveOperationalPhase(
        { ...base, resultsPublic: true },
        new Date("2026-07-01T00:00:00Z"),
      ),
    ).toBe("RESULTS_PUBLISHED");
  });
});
