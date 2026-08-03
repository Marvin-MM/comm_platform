import { describe, expect, test } from "bun:test";
import { BlindJudgingPolicy } from "../../../../src/application/judging/BlindJudgingPolicy";
import type { Transaction } from "../../../../src/domain/shared-kernel/ports/UnitOfWork";

const tx = {} as Transaction;

/**
 * Blind judging (§25.2) is decided by three facts at once, and each one is a way to get it
 * wrong. These tests pin the decision itself, because the failure mode is silent: a blind that
 * does not apply looks exactly like a blind that does until someone reads the response body.
 */
function build(options: {
  membershipRole?: string | null;
  assignmentCount?: number;
  policyBlind?: boolean;
}) {
  const calls = { policyConsulted: 0 };

  const memberships = {
    findByOrgAndUser: async () =>
      options.membershipRole
        ? { role: options.membershipRole, active: true, status: "ACTIVE" }
        : null,
  } as never;

  const assignments = {
    listForJudge: async () =>
      Array.from({ length: options.assignmentCount ?? 0 }, () => ({
        submissionId: null,
      })),
  } as never;

  const policies = {
    anyActiveBlindJudging: async () => {
      calls.policyConsulted += 1;
      return options.policyBlind ?? false;
    },
  } as never;

  return {
    policy: new BlindJudgingPolicy(policies, memberships, assignments),
    calls,
  };
}

const viewer = { viewerUserId: "u1", orgId: "o1", challengeId: "c1" };

describe("BlindJudgingPolicy", () => {
  test("blinds an assigned judge when the active policy says so", async () => {
    const { policy } = build({ assignmentCount: 1, policyBlind: true });
    expect(await policy.appliesTo(viewer, tx)).toBe(true);
  });

  test("does not blind when the active policy does not ask for it", async () => {
    const { policy } = build({ assignmentCount: 1, policyBlind: false });
    expect(await policy.appliesTo(viewer, tx)).toBe(false);
  });

  test("never blinds an organizer", async () => {
    // An organizer must be able to see who submitted what to run the event — chase a missing
    // submission, resolve a conflict, disqualify an entry. Blinding them protects nobody,
    // because they hold every other view of the same data.
    const { policy, calls } = build({
      membershipRole: "ADMIN",
      assignmentCount: 1,
      policyBlind: true,
    });
    expect(await policy.appliesTo(viewer, tx)).toBe(false);
    // Short-circuits before consulting the policy at all.
    expect(calls.policyConsulted).toBe(0);
  });

  test("an organizer who is also a judge keeps the organizer view", async () => {
    // Hiding identity in one screen while leaving it readable in the admin screens would be a
    // false assurance, which is worse than no blind: it invites people to rely on it.
    const { policy } = build({
      membershipRole: "OWNER",
      assignmentCount: 3,
      policyBlind: true,
    });
    expect(await policy.appliesTo(viewer, tx)).toBe(false);
  });

  test("someone who is neither organizer nor judge is not blinded", async () => {
    // They are not reading through a judging path, so there is nothing to blind — and RLS
    // already decides whether they see the rows at all.
    const { policy, calls } = build({ assignmentCount: 0, policyBlind: true });
    expect(await policy.appliesTo(viewer, tx)).toBe(false);
    expect(calls.policyConsulted).toBe(0);
  });

  test("an anonymous viewer fails closed", async () => {
    // Unreachable today because RLS refuses first. If that ever changed, the safe default is
    // to hide identity rather than to reveal it.
    const { policy } = build({ assignmentCount: 0, policyBlind: false });
    expect(
      await policy.appliesTo({ ...viewer, viewerUserId: null }, tx),
    ).toBe(true);
  });
});
