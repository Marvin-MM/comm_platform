import {
  canonicalRevalidationPayload,
  tagsForRevalidationEvent,
  verifyRevalidationSignature,
  type RevalidationEvent,
} from "@/lib/revalidation/events";
import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";

const secret = "test-revalidation-secret-at-least-32-characters";

function signed(
  overrides: Partial<Omit<RevalidationEvent, "signature">> = {},
): RevalidationEvent {
  const payload = {
    eventId: "evt-1",
    type: "public.challenge.changed" as const,
    timestamp: 1_750_000_000_000,
    correlationId: "corr-1",
    orgSlug: "example-org",
    challengeSlug: "summer-build",
    ...overrides,
  };
  return {
    ...payload,
    signature: createHmac("sha256", secret)
      .update(canonicalRevalidationPayload(payload))
      .digest("hex"),
  };
}

describe("public revalidation contract", () => {
  it("signs every scoped field in a canonical payload", () => {
    const event = signed();
    expect(verifyRevalidationSignature(event, secret)).toBe(true);
    expect(
      verifyRevalidationSignature(
        { ...event, challengeSlug: "tampered" },
        secret,
      ),
    ).toBe(false);
  });

  it("maps only controlled tags", () => {
    expect(tagsForRevalidationEvent(signed())).toEqual([
      "public:challenges",
      "sitemap",
      "public:challenge:example-org:summer-build",
    ]);
  });

  it("requires result and announcement scope", () => {
    expect(
      tagsForRevalidationEvent(
        signed({ type: "public.results.published" }),
      ),
    ).toEqual([]);
    expect(
      tagsForRevalidationEvent(
        signed({
          type: "public.announcements.changed",
          announcementScopeId: "challenge-1",
        }),
      ),
    ).toEqual(["public:announcements:challenge-1"]);
  });
});
