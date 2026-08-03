import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "./generated/client";

export type { PrismaClient };
export type PrismaTx = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends" | "$use"
>;

let pool: Pool | null = null;
let client: PrismaClient | null = null;

/**
 * Number of live holders of the shared client.
 *
 * The client is a per-process singleton so that one pool serves the whole service. That is
 * right in production, where exactly one composition root is built and torn down — but it
 * makes the pool shared mutable state as soon as two composition roots coexist, which is
 * routine in the test suite: eighteen files call `createContainer()` and nineteen dispose one.
 * Without counting, the first `dispose()` calls `pool.end()` while other holders still have a
 * reference, and every later query fails with "Cannot use a pool after calling end on the
 * pool". The failure surfaces in whichever file happens to run next, so it reads as an
 * unrelated flake rather than as teardown ordering.
 *
 * Counting keeps production behaviour identical — one acquire, one release, real teardown —
 * and makes an extra holder safe instead of destructive.
 */
let holders = 0;

export function createPrismaClient(databaseUrl: string): PrismaClient {
  holders += 1;
  if (client) {
    return client;
  }
  pool = new Pool({ connectionString: databaseUrl });
  const adapter = new PrismaPg(pool);
  client = new PrismaClient({ adapter });
  return client;
}

/**
 * Live connection-pool counters for the §22.2 saturation metric.
 *
 * Read from the `pg` pool the Prisma driver adapter is built on; Prisma itself does not
 * expose pool state. Returns null before the client is created, so a sampler can simply skip.
 */
export function getPoolStats(): {
  total: number;
  idle: number;
  waiting: number;
  max: number;
} | null {
  if (!pool) return null;
  // `max` is not on the public typing but is the pool's configured ceiling; `pg` defaults
  // to 10 when unset.
  const max = (pool as unknown as { options?: { max?: number } }).options?.max ?? 10;
  return {
    total: pool.totalCount,
    idle: pool.idleCount,
    waiting: pool.waitingCount,
    max,
  };
}

export function getPrismaClient(): PrismaClient {
  if (!client) {
    throw new Error("Prisma client not initialized. Call createPrismaClient first.");
  }
  return client;
}

/**
 * Releases one holder. The pool is closed only when the last one lets go.
 *
 * Idempotent below zero: a double-dispose is a no-op rather than an underflow that would let a
 * later acquire tear down a live pool.
 */
export async function disconnectPrisma(): Promise<void> {
  if (holders > 0) holders -= 1;
  if (holders > 0) return;

  if (client) {
    await client.$disconnect();
    client = null;
  }
  if (pool) {
    await pool.end();
    pool = null;
  }
}
