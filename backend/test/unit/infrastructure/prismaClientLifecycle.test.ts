import { afterEach, describe, expect, test } from "bun:test";
import {
  createPrismaClient,
  disconnectPrisma,
  getPoolStats,
} from "../../../src/infrastructure/persistence/prisma/client";

/**
 * Shared-client lifecycle (§24, graceful shutdown).
 *
 * The Prisma client is a per-process singleton so that one connection pool serves the whole
 * service. That makes the pool shared mutable state the moment two composition roots coexist —
 * routine in the test suite, where eighteen files build a container and nineteen tear one down.
 *
 * Before reference counting, the first `dispose()` ran `pool.end()` while other holders still
 * held the same client, and their next query failed with "Cannot use a pool after calling end
 * on the pool". Because the victim was whichever file ran next, it read as an unrelated flake:
 * the suite showed timeouts in `myWork`, `slug constraints`, `account security` and
 * `auth code delivery` that all passed in isolation.
 *
 * These tests assert the counting directly, because the symptom is order-dependent and would
 * otherwise only be caught by whichever full-suite run happened to interleave badly.
 */
describe("shared Prisma client lifecycle", () => {
  const url = process.env.DATABASE_URL ?? "postgresql://localhost:5432/unused";

  afterEach(async () => {
    // Drain any holder this file left behind so it cannot leak into another file.
    for (let i = 0; i < 8 && getPoolStats() !== null; i += 1) {
      await disconnectPrisma();
    }
  });

  test("a second holder receives the same client", () => {
    // The singleton is deliberate: one pool per process. This pins that intent so a future
    // change to per-container pools has to be a conscious decision.
    const first = createPrismaClient(url);
    const second = createPrismaClient(url);
    expect(second).toBe(first);
  });

  test("releasing one of two holders leaves the pool usable", async () => {
    createPrismaClient(url);
    createPrismaClient(url);

    await disconnectPrisma();

    // The surviving holder must still see a live pool. `getPoolStats` reads the underlying
    // `pg` pool and returns null only once it has been torn down.
    expect(getPoolStats()).not.toBeNull();
  });

  test("the pool is torn down when the last holder releases", async () => {
    createPrismaClient(url);
    createPrismaClient(url);

    await disconnectPrisma();
    await disconnectPrisma();

    expect(getPoolStats()).toBeNull();
  });

  test("a single acquire and release still tears down — production behaviour is unchanged", async () => {
    createPrismaClient(url);
    await disconnectPrisma();
    expect(getPoolStats()).toBeNull();
  });

  test("a double release does not underflow into tearing down a later pool", async () => {
    createPrismaClient(url);
    await disconnectPrisma();
    await disconnectPrisma(); // extra release, e.g. dispose() called twice on shutdown

    // A negative count would make the next acquire's pool eligible for immediate teardown.
    createPrismaClient(url);
    expect(getPoolStats()).not.toBeNull();
    await disconnectPrisma();
    expect(getPoolStats()).toBeNull();
  });

  test("acquiring again after a full teardown builds a fresh pool", async () => {
    createPrismaClient(url);
    await disconnectPrisma();
    expect(getPoolStats()).toBeNull();

    createPrismaClient(url);
    expect(getPoolStats()).not.toBeNull();
  });
});
