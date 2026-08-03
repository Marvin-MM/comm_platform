import { describe, expect, test } from "bun:test";
import { MatchmakingPost } from "../../../../src/domain/team/entities/MatchmakingPost";

describe("MatchmakingPost", () => {
  test("withdraw sets active false", () => {
    const post = MatchmakingPost.create({
      id: "p1",
      orgId: "o1",
      challengeId: "c1",
      authorId: "u1",
      teamId: null,
      kind: "SOLO",
      title: "Hi",
      body: "Body",
      skills: ["ts"],
      openRoles: [],
      active: true,
      timezone: null,
      availability: null,
      languages: [],
      remotePreference: null,
      trackId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const at = new Date("2026-06-01T00:00:00Z");
    const withdrawn = post.withdraw(at);
    expect(withdrawn.active).toBe(false);
    expect(withdrawn.updatedAt).toEqual(at);
    expect(post.active).toBe(true);
  });
});
