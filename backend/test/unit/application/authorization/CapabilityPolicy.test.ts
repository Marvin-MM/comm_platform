import { describe, expect, test } from "bun:test";
import {
  CapabilityPolicy,
  type CapabilityFacts,
} from "../../../../src/application/authorization/CapabilityPolicy";

const policy = new CapabilityPolicy();

function facts(overrides: CapabilityFacts = {}): CapabilityFacts {
  return { authenticated: true, ...overrides };
}

describe("CapabilityPolicy", () => {
  test("organization administration requires an active owner or admin", () => {
    expect(
      policy.allows(
        "organization:members:manage",
        facts({ orgMembership: { role: "ADMIN", status: "ACTIVE" } }),
      ),
    ).toBe(true);
    expect(
      policy.allows(
        "organization:members:manage",
        facts({ orgMembership: { role: "ADMIN", status: "SUSPENDED" } }),
      ),
    ).toBe(false);
    expect(
      policy.allows(
        "organization:members:manage",
        facts({
          orgMembership: { role: "COMMUNITY_MEMBER", status: "ACTIVE" },
        }),
      ),
    ).toBe(false);
  });

  test("team leads manage rosters without organization membership", () => {
    expect(
      policy.allows(
        "team:manage",
        facts({
          teamMembership: { role: "LEAD", status: "ACTIVE" },
        }),
      ),
    ).toBe(true);
  });

  test("conflicted and recused judges cannot score", () => {
    expect(
      policy.allows(
        "score:finalize",
        facts({
          judgeAssignment: {
            status: "ACCEPTED",
            conflictStatus: "CONFLICT_DECLARED",
          },
        }),
      ),
    ).toBe(false);
    expect(
      policy.allows(
        "score:finalize",
        facts({
          judgeAssignment: {
            status: "RECUSED",
            conflictStatus: "NO_CONFLICT",
          },
        }),
      ),
    ).toBe(false);
  });

  test("resource authors can manage their own announcement", () => {
    expect(
      policy.allows("announcement:manage", facts({ ownsResource: true })),
    ).toBe(true);
  });

  test("active participants can manage matchmaking without organization membership", () => {
    expect(
      policy.allows(
        "matchmaking:manage",
        facts({ participant: { status: "ACTIVE" } }),
      ),
    ).toBe(true);
    expect(
      policy.allows(
        "matchmaking:manage",
        facts({ participant: { status: "WITHDRAWN" } }),
      ),
    ).toBe(false);
  });
});
