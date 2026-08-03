import type Redis from "ioredis";
import type { Cache } from "../../../domain/shared-kernel/ports/Cache";
import type { Metrics } from "../../../domain/shared-kernel/ports/Metrics";
import type { Logger } from "../../../shared/logging/logger";

const KEY_PREFIX = "cache:";
const LEASE_PREFIX = "cachelock:";

/** Distinguishes "cached absence" from "no entry", so a null result can be cached. */
interface Envelope<T> {
  readonly v: T | null;
}

export interface RedisCacheAdapterOptions {
  /** Lease held while one caller populates a cold key. */
  readonly singleFlightLeaseMs: number;
  /** How long a losing caller waits for the winner before loading itself. */
  readonly singleFlightWaitMs: number;
  /** TTL for a cached `null`. Shorter than a hit, so absences recover quickly. */
  readonly negativeTtlSeconds: number;
}

/**
 * Redis cache-aside adapter (§19).
 *
 * Every Redis interaction is wrapped so a cache-layer failure degrades to a direct load
 * instead of surfacing as a request error. The cache is an optimisation, never a dependency
 * of correctness — the reads it fronts remain authorized by RLS.
 */
export class RedisCacheAdapter implements Cache {
  constructor(
    private readonly redis: Redis,
    private readonly logger: Logger,
    private readonly metrics: Metrics,
    private readonly options: RedisCacheAdapterOptions,
  ) {}

  async get<T>(key: string): Promise<T | null> {
    const envelope = await this.readEnvelope<T>(key);
    return envelope ? envelope.v : null;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    await this.writeEnvelope(key, { v: value }, ttlSeconds);
  }

  async del(key: string): Promise<void> {
    await this.guard("del", async () => {
      await this.redis.del(`${KEY_PREFIX}${key}`);
      this.metrics.inc("cache_invalidations_total", { kind: "key" });
    });
  }

  async delByPrefix(prefix: string): Promise<void> {
    await this.guard("delByPrefix", async () => {
      const pattern = `${KEY_PREFIX}${prefix}*`;
      let cursor = "0";
      let removed = 0;
      do {
        const [next, keys] = await this.redis.scan(
          cursor,
          "MATCH",
          pattern,
          "COUNT",
          100,
        );
        cursor = next;
        if (keys.length > 0) {
          await this.redis.del(...keys);
          removed += keys.length;
        }
      } while (cursor !== "0");
      this.metrics.inc("cache_invalidations_total", { kind: "prefix" }, 1);
      if (removed > 0) {
        this.metrics.inc("cache_keys_evicted_total", {}, removed);
      }
    });
  }

  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    load: () => Promise<T | null>,
  ): Promise<T | null> {
    if (ttlSeconds <= 0) {
      // Caching disabled for this surface by configuration.
      return load();
    }

    const cached = await this.readEnvelope<T>(key);
    if (cached) {
      this.metrics.inc("cache_reads_total", { result: "hit" });
      return cached.v;
    }

    // Single-flight: the lease winner populates, losers wait briefly and re-read.
    const acquired = await this.acquireLease(key);
    if (!acquired) {
      const waited = await this.waitForEntry<T>(key);
      if (waited) {
        this.metrics.inc("cache_reads_total", { result: "hit_after_wait" });
        return waited.v;
      }
      // The winner died or is slow. Loading directly is always safe — the lease is an
      // optimisation, not a correctness mechanism.
      this.metrics.inc("cache_reads_total", { result: "miss_lease_timeout" });
      return load();
    }

    try {
      const value = await load();
      // A null result is cached too, with a shorter TTL, so a flood of requests for a
      // non-existent slug does not become a flood of queries.
      await this.writeEnvelope(
        key,
        { v: value },
        value === null ? this.options.negativeTtlSeconds : ttlSeconds,
      );
      this.metrics.inc("cache_reads_total", {
        result: value === null ? "miss_negative" : "miss_filled",
      });
      return value;
    } finally {
      await this.releaseLease(key);
    }
  }

  private async readEnvelope<T>(key: string): Promise<Envelope<T> | null> {
    return this.guard("get", async () => {
      const raw = await this.redis.get(`${KEY_PREFIX}${key}`);
      if (raw === null) return null;
      return JSON.parse(raw) as Envelope<T>;
    });
  }

  private async writeEnvelope<T>(
    key: string,
    envelope: Envelope<T>,
    ttlSeconds: number,
  ): Promise<void> {
    await this.guard("set", async () => {
      // Jitter spreads expiry so a batch of keys populated together does not all fall due
      // in the same second and re-stampede.
      await this.redis.set(
        `${KEY_PREFIX}${key}`,
        JSON.stringify(envelope),
        "EX",
        jitterTtl(ttlSeconds),
      );
    });
  }

  /**
   * Tries to become the caller that populates `key`.
   *
   * Deliberately does not go through `guard`: `SET ... NX` returns `null` when the key
   * already exists, which is exactly the value `guard` returns on a Redis *failure*. Treating
   * those alike made every concurrent caller believe it had won the lease, defeating
   * single-flight entirely. The two cases need opposite answers — a lost race waits, a broken
   * Redis loads directly — so they are distinguished here explicitly.
   */
  private async acquireLease(key: string): Promise<boolean> {
    try {
      const result = await this.redis.set(
        `${LEASE_PREFIX}${key}`,
        "1",
        "PX",
        this.options.singleFlightLeaseMs,
        "NX",
      );
      // "OK" → won. null → another caller holds it, so wait for their write.
      return result === "OK";
    } catch (error) {
      this.metrics.inc("cache_errors_total", { operation: "lease" });
      this.logger.warn(
        { err: error instanceof Error ? error.message : "unknown" },
        "Cache lease failed; loading without stampede protection",
      );
      // No coordination available: load directly rather than wait for an entry that will
      // never appear.
      return true;
    }
  }

  private async releaseLease(key: string): Promise<void> {
    await this.guard("lease_release", async () => {
      await this.redis.del(`${LEASE_PREFIX}${key}`);
    });
  }

  /** Polls briefly for the lease winner's write. */
  private async waitForEntry<T>(key: string): Promise<Envelope<T> | null> {
    const deadline = Date.now() + this.options.singleFlightWaitMs;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      const entry = await this.readEnvelope<T>(key);
      if (entry) return entry;
    }
    return null;
  }

  /**
   * Runs a Redis interaction, converting any failure into `null` plus a metric.
   *
   * §19: cache failures must not corrupt source-of-truth state. A cache outage must look
   * like a permanent miss, not a request error.
   */
  private async guard<T>(
    operation: string,
    work: () => Promise<T>,
  ): Promise<T | null> {
    try {
      return await work();
    } catch (error) {
      this.metrics.inc("cache_errors_total", { operation });
      this.logger.warn(
        { err: error instanceof Error ? error.message : "unknown", operation },
        "Cache operation failed; continuing without cache",
      );
      return null;
    }
  }
}

/** ±10% spread, floor of 1s. */
function jitterTtl(ttlSeconds: number): number {
  const spread = Math.max(1, Math.floor(ttlSeconds * 0.1));
  const delta = Math.floor(Math.random() * (spread * 2 + 1)) - spread;
  return Math.max(1, ttlSeconds + delta);
}
