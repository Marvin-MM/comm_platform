import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { createHmac } from "node:crypto";
import { canonicalRevalidationPayload } from "@/lib/revalidation/events";

/**
 * The backend-to-frontend revalidation endpoint (§12).
 *
 * The signing module had unit tests; **the route handler itself had none**. That is the half
 * that decides whether an unsigned, replayed or stale event actually reaches `revalidateTag`,
 * so it is the half worth testing.
 *
 * Redis and `next/cache` are stubbed because the assertions are about the decision the route
 * makes, not about Upstash's behaviour.
 */

const SECRET = "test-revalidate-secret-min-16";

const revalidated: string[] = [];
const redisState = { value: "OK" as string | null, throws: false, calls: 0 };

vi.mock("next/cache", () => ({
  revalidateTag: (tag: string) => {
    revalidated.push(tag);
  },
}));

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async set() {
      redisState.calls += 1;
      if (redisState.throws) throw new Error("upstash unreachable");
      return redisState.value;
    }
  },
}));

vi.mock("@/lib/env", () => ({
  env: {
    REVALIDATE_SECRET: SECRET,
    UPSTASH_REDIS_REST_URL: "https://upstash.test",
    UPSTASH_REDIS_REST_TOKEN: "token",
  },
}));

function signedEvent(overrides: Record<string, unknown> = {}) {
  const base = {
    eventId: crypto.randomUUID(),
    type: "public.challenge.changed",
    correlationId: crypto.randomUUID(),
    timestamp: Date.now(),
    orgSlug: "acme",
    challengeSlug: "build-something",
    ...overrides,
  };
  const canonical = canonicalRevalidationPayload(base as never);
  const signature = createHmac("sha256", SECRET).update(canonical).digest("hex");
  return { ...base, signature };
}

async function post(body: unknown) {
  const { POST } = await import("@/app/api/revalidate/route");
  const request = new Request("http://localhost/api/revalidate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return POST(request as never);
}

beforeEach(() => {
  revalidated.length = 0;
  redisState.value = "OK";
  redisState.throws = false;
  redisState.calls = 0;
  vi.resetModules();
});
afterEach(() => vi.restoreAllMocks());

describe("POST /api/revalidate", () => {
  it("accepts a correctly signed event and revalidates the derived tags", async () => {
    const response = await post(signedEvent());
    expect(response.status).toBe(200);
    // Tags are derived server-side from the event type — the caller never supplies them.
    expect(revalidated.length).toBeGreaterThan(0);
    expect(revalidated.every((tag) => tag.startsWith("public:") || tag === "sitemap")).toBe(
      true,
    );
  });

  it("rejects a tampered payload even though the signature is well-formed", async () => {
    const event = signedEvent();
    // The canonical payload pins every scoped field, so changing one after signing must fail.
    const response = await post({ ...event, orgSlug: "someone-else" });

    expect(response.status).toBe(401);
    expect(revalidated).toEqual([]);
  });

  it("rejects an unsigned event", async () => {
    const event = signedEvent();
    const response = await post({ ...event, signature: "0".repeat(64) });
    expect(response.status).toBe(401);
    expect(revalidated).toEqual([]);
  });

  it("rejects an event outside the replay window", async () => {
    // Ten minutes old. A valid signature is not enough — a captured request must not stay
    // usable indefinitely.
    const response = await post(signedEvent({ timestamp: Date.now() - 10 * 60 * 1000 }));
    expect(response.status).toBe(401);
    expect(revalidated).toEqual([]);
  });

  it("treats a replayed event id as an idempotent no-op, not an error", async () => {
    // `SET NX` returning null means the id was already seen. At-least-once delivery makes
    // this the normal case, so it must not read as a failure to the sender.
    redisState.value = null;
    const response = await post(signedEvent());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ duplicate: true });
    expect(revalidated).toEqual([]);
  });

  it("fails closed when the replay store is unreachable", async () => {
    // Without dedupe there is no replay protection, so proceeding would be worse than
    // refusing.
    redisState.throws = true;
    const response = await post(signedEvent());

    expect(response.status).toBe(503);
    expect(revalidated).toEqual([]);
  });

  it("rejects an unknown event type", async () => {
    const response = await post(signedEvent({ type: "something.invented" }));
    expect(response.status).toBe(400);
    expect(revalidated).toEqual([]);
  });

  it("rejects an event whose type requires scope it did not supply", async () => {
    // `public.results.published` cannot be turned into a tag without knowing which challenge.
    // Deriving nothing and answering 200 anyway would be a silent no-op the sender never
    // learns about, so the route refuses instead.
    const response = await post(
      signedEvent({
        type: "public.results.published",
        orgSlug: undefined,
        challengeSlug: undefined,
      }),
    );
    expect(response.status).toBe(400);
    expect(revalidated).toEqual([]);
  });

  it("removing a signed field invalidates the signature", async () => {
    // The canonical payload pins every scoped field with an explicit null, so dropping one
    // after signing is tampering rather than an omission.
    const event = signedEvent();
    delete (event as Record<string, unknown>).challengeSlug;

    const response = await post(event);
    expect(response.status).toBe(401);
    expect(revalidated).toEqual([]);
  });

  it("cannot be made to invalidate an arbitrary tag or path", async () => {
    // There is no `tags` or `path` input by design; anything extra is ignored rather than
    // honoured.
    const response = await post({
      ...signedEvent(),
      tags: ["everything"],
      path: "/",
    });

    expect(response.status).toBe(200);
    expect(revalidated).not.toContain("everything");
    expect(revalidated.every((tag) => tag.startsWith("public:") || tag === "sitemap")).toBe(
      true,
    );
  });

  it("refuses malformed JSON without throwing", async () => {
    const { POST } = await import("@/app/api/revalidate/route");
    const request = new Request("http://localhost/api/revalidate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });
    const response = await POST(request as never);
    expect(response.status).toBe(400);
  });
});
