import { describe, expect, it } from "vitest";
import { queryKeys } from "@/lib/backend/query-keys";

describe("queryKeys tenant isolation", () => {
  it("includes orgId in organization-scoped keys", () => {
    const a = queryKeys.challenge("org-a", "ch-1");
    const b = queryKeys.challenge("org-b", "ch-1");
    expect(a).not.toEqual(b);
    expect(a).toContain("org-a");
    expect(b).toContain("org-b");
  });

  it("separates public and private challenge keys", () => {
    const pub = queryKeys.publicChallenge("acme", "hack");
    const priv = queryKeys.challenge("org-1", "hack-id");
    expect(pub[0]).toBe("public");
    expect(priv[0]).toBe("org");
  });

  it("scopes results and submissions distinctly", () => {
    expect(queryKeys.challengeResults("o", "c")).toEqual([
      "org",
      "o",
      "challenge",
      "c",
      "results",
    ]);
    expect(queryKeys.submissionAssets("o", "s")[3]).toBe("s");
  });

  it("keeps team workflow keys tenant scoped", () => {
    expect(queryKeys.teamInvitations("o1", "t1")).not.toEqual(
      queryKeys.teamInvitations("o2", "t1"),
    );
    expect(queryKeys.teamJoinRequests("o1", "t1")).toContain("o1");
    expect(queryKeys.teamRoster("o1", "t1")).toEqual([
      "org",
      "o1",
      "team",
      "t1",
      "roster",
    ]);
    expect(queryKeys.teamSubmission("o1", "t1")).not.toEqual(
      queryKeys.teamSubmission("o2", "t1"),
    );
  });

  it("isolates scorecards, readiness, result previews, and receipts", () => {
    expect(queryKeys.myScorecards("o1", "c")).not.toEqual(
      queryKeys.myScorecards("o2", "c"),
    );
    expect(queryKeys.challengePublishReadiness("o", "c")).toEqual([
      "org",
      "o",
      "challenge",
      "c",
      "publish-readiness",
    ]);
    expect(queryKeys.resultPreparation("o", "c")).not.toEqual(
      queryKeys.challengeResults("o", "c"),
    );
    expect(queryKeys.submissionReceipt("o", "s", 2)).toContain(2);
  });
});
