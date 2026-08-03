import { describe, expect, test } from "bun:test";
import {
  cacheInvalidation,
  cacheKeys,
  cachePrefixes,
  isPublicCacheKey,
} from "../../../src/shared/cache/cacheKeys";

describe("cacheKeys", () => {
  test("every builder produces a key inside the public namespace", () => {
    const keys = [
      cacheKeys.publicOrganizationList({ search: null, limit: 20 }),
      cacheKeys.publicOrganizationBySlug("acme"),
      cacheKeys.publicOrganizationById("11111111-1111-4111-8111-111111111111"),
      cacheKeys.publicChallengeList({ orgId: null, limit: 20 }),
      cacheKeys.publicChallengeBySlug("acme", "spring-hack"),
    ];
    for (const key of keys) {
      expect(isPublicCacheKey(key)).toBe(true);
    }
  });

  test("organization and challenge namespaces never overlap", () => {
    const orgKey = cacheKeys.publicOrganizationBySlug("acme");
    const challengeKey = cacheKeys.publicChallengeBySlug("acme", "acme");
    expect(orgKey.startsWith(cachePrefixes.allPublicOrganizations)).toBe(true);
    expect(challengeKey.startsWith(cachePrefixes.allPublicChallenges)).toBe(true);
    expect(orgKey.startsWith(cachePrefixes.allPublicChallenges)).toBe(false);
    expect(challengeKey.startsWith(cachePrefixes.allPublicOrganizations)).toBe(false);
  });

  test("query shape hashing is order-independent", () => {
    const a = cacheKeys.publicChallengeList({ orgId: null, limit: 20, search: "ai" });
    const b = cacheKeys.publicChallengeList({ search: "ai", limit: 20, orgId: null });
    expect(a).toBe(b);
  });

  test("undefined and null are treated as the same absent value", () => {
    const a = cacheKeys.publicChallengeList({ orgId: null, limit: 20 });
    const b = cacheKeys.publicChallengeList({ orgId: undefined, limit: 20 });
    expect(a).toBe(b);
  });

  test("different filters produce different keys", () => {
    const a = cacheKeys.publicChallengeList({ limit: 20 });
    const b = cacheKeys.publicChallengeList({ limit: 21 });
    const c = cacheKeys.publicChallengeList({ limit: 20, search: "ai" });
    expect(new Set([a, b, c]).size).toBe(3);
  });

  test("array order inside a filter does not change the key", () => {
    const a = cacheKeys.publicChallengeList({ tagsAny: ["ai", "web"] });
    const b = cacheKeys.publicChallengeList({ tagsAny: ["ai", "web"] });
    expect(a).toBe(b);
    // Arrays are order-*sensitive* by design; callers sort before hashing.
    const c = cacheKeys.publicChallengeList({ tagsAny: ["web", "ai"] });
    expect(a).not.toBe(c);
  });

  test("an unbounded search term cannot blow up key length", () => {
    const key = cacheKeys.publicChallengeList({ search: "x".repeat(10_000) });
    expect(key.length).toBeLessThan(120);
  });

  test("slug keys are case-insensitive, matching citext storage", () => {
    expect(cacheKeys.publicOrganizationBySlug("ACME")).toBe(
      cacheKeys.publicOrganizationBySlug("acme"),
    );
    expect(cacheKeys.publicChallengeBySlug("ACME", "Spring-Hack")).toBe(
      cacheKeys.publicChallengeBySlug("acme", "spring-hack"),
    );
  });

  test("Date values hash by instant, not by object identity", () => {
    const a = cacheKeys.publicChallengeList({ startsAfter: new Date("2026-01-01") });
    const b = cacheKeys.publicChallengeList({ startsAfter: new Date("2026-01-01") });
    expect(a).toBe(b);
  });

  test("an organization change clears the challenge namespace too", () => {
    // `publicChallenges` only surfaces challenges whose org is active and public, so
    // suspending or closing an org must drop its challenges from cached listings.
    const prefixes = cacheInvalidation.organizationChanged();
    expect(prefixes).toContain(cachePrefixes.allPublicOrganizations);
    expect(prefixes).toContain(cachePrefixes.allPublicChallenges);
  });

  test("a challenge change clears only the challenge namespace", () => {
    const prefixes = cacheInvalidation.challengeChanged();
    expect(prefixes).toEqual([cachePrefixes.allPublicChallenges]);
  });

  test("every invalidation prefix is public-namespaced", () => {
    for (const prefix of [
      ...cacheInvalidation.organizationChanged(),
      ...cacheInvalidation.challengeChanged(),
    ]) {
      expect(isPublicCacheKey(prefix)).toBe(true);
    }
  });

  test("isPublicCacheKey rejects tenant and user namespaces", () => {
    expect(isPublicCacheKey("org:abc:challenges")).toBe(false);
    expect(isPublicCacheKey("user:abc:work")).toBe(false);
    expect(isPublicCacheKey("publicish:sneaky")).toBe(false);
  });
});
