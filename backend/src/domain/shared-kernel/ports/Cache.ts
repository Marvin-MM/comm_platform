/**
 * Cache-aside port (§19).
 *
 * Keys must never conflate public and private/tenant data; `src/shared/cache/cacheKeys.ts`
 * owns key construction so that separation is structural rather than conventional.
 *
 * A cache entry is never a security boundary. Every read fronted by this port is
 * independently authorized by RLS, and implementations must degrade to a direct load rather
 * than propagate a cache failure.
 */
export interface Cache {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  delByPrefix(prefix: string): Promise<void>;

  /**
   * Cache-aside read with stampede protection.
   *
   * On a miss, exactly one concurrent caller should run `load`; the others wait briefly and
   * re-read. If the wait elapses without a populated entry, a waiter runs `load` itself —
   * correctness never depends on winning a lease.
   *
   * `load` returning `null` is stored as a negative entry with a shorter TTL, so repeated
   * requests for a non-existent slug cannot hammer the database.
   *
   * Implementations must never throw for cache-layer failures: a Redis outage degrades to
   * calling `load` directly.
   */
  getOrSet<T>(
    key: string,
    ttlSeconds: number,
    load: () => Promise<T | null>,
  ): Promise<T | null>;
}
