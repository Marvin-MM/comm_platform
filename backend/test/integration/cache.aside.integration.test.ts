import { beforeAll, afterAll, beforeEach, describe, expect, test } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { RedisCacheAdapter } from "../../src/infrastructure/cache/redis-cache-adapter/RedisCacheAdapter";
import { InMemoryMetrics } from "../../src/infrastructure/observability/InMemoryMetrics";
import {
  cacheInvalidation,
  cacheKeys,
  isPublicCacheKey,
} from "../../src/shared/cache/cacheKeys";
import { ensureTestInfra } from "../helpers/ensureInfra";

/**
 * Gate 3 — cache-aside with stampede protection (§19) against real Redis.
 */
describe("public read cache", () => {
  let container: AppContainer;
  /** Unique per run so a shared Redis instance cannot leak state between runs. */
  let ns: string;

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
  });

  afterAll(async () => {
    await container?.dispose().catch(() => undefined);
  });

  beforeEach(() => {
    ns = `public:test-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}:`;
  });

  test("first read loads, second read hits the cache", async () => {
    let loads = 0;
    const key = `${ns}one`;
    const load = async () => {
      loads += 1;
      return { value: "fresh" };
    };

    expect(await container.cache.getOrSet(key, 60, load)).toEqual({ value: "fresh" });
    expect(await container.cache.getOrSet(key, 60, load)).toEqual({ value: "fresh" });
    expect(loads).toBe(1);
  });

  test("a null result is cached as an absence, not re-loaded", async () => {
    let loads = 0;
    const key = `${ns}missing`;
    const load = async () => {
      loads += 1;
      return null;
    };

    expect(await container.cache.getOrSet(key, 60, load)).toBeNull();
    expect(await container.cache.getOrSet(key, 60, load)).toBeNull();
    // Negative caching: a flood of requests for a non-existent slug must not become a
    // flood of queries.
    expect(loads).toBe(1);
  });

  test("invalidation by key forces the next read to reload", async () => {
    let loads = 0;
    const key = `${ns}invalidate-key`;
    const load = async () => {
      loads += 1;
      return { loads };
    };

    await container.cache.getOrSet(key, 60, load);
    await container.cache.del(key);
    await container.cache.getOrSet(key, 60, load);
    expect(loads).toBe(2);
  });

  test("invalidation by prefix clears every key beneath it", async () => {
    const a = `${ns}group:a`;
    const b = `${ns}group:b`;
    const outside = `${ns}other:c`;
    await container.cache.set(a, { v: 1 }, 60);
    await container.cache.set(b, { v: 2 }, 60);
    await container.cache.set(outside, { v: 3 }, 60);

    await container.cache.delByPrefix(`${ns}group:`);

    expect(await container.cache.get(a)).toBeNull();
    expect(await container.cache.get(b)).toBeNull();
    // Keys outside the prefix must survive.
    expect(await container.cache.get<{ v: number }>(outside)).toEqual({ v: 3 });
  });

  test("N concurrent cold reads trigger exactly one load", async () => {
    let loads = 0;
    const key = `${ns}stampede`;
    const load = async () => {
      loads += 1;
      // Long enough that every waiter is parked on the lease.
      await new Promise((r) => setTimeout(r, 150));
      return { loads };
    };

    const results = await Promise.all(
      Array.from({ length: 20 }, () => container.cache.getOrSet(key, 60, load)),
    );

    // Single-flight: one caller populates, the other 19 wait and read its result.
    expect(loads).toBe(1);
    for (const result of results) {
      expect(result).toEqual({ loads: 1 });
    }
  });

  test("a slow loader that outlives the wait window still yields a correct answer", async () => {
    // A short wait window with a slower loader: waiters give up and load themselves rather
    // than returning nothing. Correctness never depends on winning the lease.
    const metrics = new InMemoryMetrics();
    const impatient = new RedisCacheAdapter(container.cacheRedis, container.logger, metrics, {
      singleFlightLeaseMs: 5_000,
      singleFlightWaitMs: 50,
      negativeTtlSeconds: 5,
    });
    let loads = 0;
    const key = `${ns}slow`;
    const load = async () => {
      loads += 1;
      await new Promise((r) => setTimeout(r, 300));
      return { ok: true };
    };

    const results = await Promise.all([
      impatient.getOrSet(key, 60, load),
      impatient.getOrSet(key, 60, load),
    ]);
    for (const result of results) {
      expect(result).toEqual({ ok: true });
    }
    expect(loads).toBeGreaterThan(1);
    expect(metrics.renderPrometheus()).toContain("miss_lease_timeout");
  });

  test("ttl of 0 disables caching for that surface", async () => {
    let loads = 0;
    const key = `${ns}disabled`;
    const load = async () => {
      loads += 1;
      return { loads };
    };
    await container.cache.getOrSet(key, 0, load);
    await container.cache.getOrSet(key, 0, load);
    expect(loads).toBe(2);
    // Nothing was written, so a later enabled read still has to load.
    expect(await container.cache.get(key)).toBeNull();
  });

  test("a Redis outage degrades to a direct load instead of erroring", async () => {
    const metrics = new InMemoryMetrics();
    // A client pointed at a closed port stands in for an outage.
    const Redis = (await import("ioredis")).default;
    const broken = new Redis("redis://127.0.0.1:6399", {
      maxRetriesPerRequest: 0,
      enableOfflineQueue: false,
      lazyConnect: true,
      retryStrategy: () => null,
    });
    broken.on("error", () => {
      /* expected during this test */
    });
    const adapter = new RedisCacheAdapter(broken, container.logger, metrics, {
      singleFlightLeaseMs: 1_000,
      singleFlightWaitMs: 50,
      negativeTtlSeconds: 5,
    });

    let loads = 0;
    const value = await adapter.getOrSet(`${ns}outage`, 60, async () => {
      loads += 1;
      return { served: "from-source" };
    });

    // §19: cache failures must not corrupt or block source-of-truth reads.
    expect(value).toEqual({ served: "from-source" });
    expect(loads).toBe(1);
    expect(metrics.renderPrometheus()).toContain("cache_errors_total");
    broken.disconnect();
  });

  test("cached entries carry a bounded TTL even though invalidation exists", async () => {
    const key = `${ns}bounded`;
    await container.cache.getOrSet(key, 60, async () => ({ v: 1 }));
    const ttl = await container.cacheRedis.ttl(`cache:${key}`);
    expect(ttl).toBeGreaterThan(0);
    // Jitter is ±10%, so the bound is 66s for a 60s nominal TTL.
    expect(ttl).toBeLessThanOrEqual(66);
  });

  test("a negative entry expires sooner than a populated one", async () => {
    const hitKey = `${ns}ttl-hit`;
    const missKey = `${ns}ttl-miss`;
    await container.cache.getOrSet(hitKey, 600, async () => ({ v: 1 }));
    await container.cache.getOrSet(missKey, 600, async () => null);

    const hitTtl = await container.cacheRedis.ttl(`cache:${hitKey}`);
    const missTtl = await container.cacheRedis.ttl(`cache:${missKey}`);
    expect(missTtl).toBeLessThan(hitTtl);
    expect(missTtl).toBeLessThanOrEqual(
      container.config.CACHE_PUBLIC_NEGATIVE_TTL_SECONDS + 2,
    );
  });

  test("real invalidation prefixes clear real read keys", async () => {
    // Wires the canonical key builders to the canonical invalidation prefixes, so a rename
    // on either side that breaks the pairing fails here rather than in production.
    const orgKey = cacheKeys.publicOrganizationBySlug(`acme-${Date.now()}`);
    const listKey = cacheKeys.publicChallengeList({ marker: ns });
    await container.cache.set(orgKey, { id: "org" }, 60);
    await container.cache.set(listKey, { edges: [] }, 60);

    for (const prefix of cacheInvalidation.organizationChanged()) {
      expect(isPublicCacheKey(prefix)).toBe(true);
      await container.cache.delByPrefix(prefix);
    }

    expect(await container.cache.get(orgKey)).toBeNull();
    expect(await container.cache.get(listKey)).toBeNull();
  });
});
