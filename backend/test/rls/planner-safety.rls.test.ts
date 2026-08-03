import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  createPrismaClient,
  disconnectPrisma,
  type PrismaClient,
} from "../../src/infrastructure/persistence/prisma/client";
import { loadConfig, resetConfigCache } from "../../src/shared/config/env";
import { ensureTestInfra } from "../helpers/ensureInfra";

/**
 * Planner-safety properties that RLS silently depends on.
 *
 * Row-level security changes how PostgreSQL is allowed to plan a query, and two of its rules
 * are easy to violate without any visible error — the database keeps returning correct rows,
 * just catastrophically slowly. Both were violated here, and neither was caught by correctness
 * tests, a full-surface API sweep, or code review.
 *
 *  1. **A VOLATILE function in a policy is re-evaluated per row.** `current_user_id()`,
 *     `current_org_id()` and `is_system_actor()` only read transaction-local GUCs, but were
 *     created without a volatility category, so SQL's VOLATILE default applied. `users_select`
 *     also calls `is_superadmin()`, which runs `EXISTS (SELECT 1 FROM public.users …)` — so
 *     scanning `users` consulted `users` once per row. A unique-email lookup cost 9,229 ms and
 *     583,370 buffer hits against 4,418 rows.
 *
 *  2. **A non-LEAKPROOF qual cannot be pushed below a policy.** An RLS policy is a security
 *     barrier, so a user predicate that might leak information about invisible rows must be
 *     evaluated *after* it — which means it can never become an index condition. `citext_eq`
 *     ships unmarked, so every citext column on this schema was excluded from index access,
 *     including `users.email` on the authentication path.
 *
 * Together those made registration take 10.7 s. With both fixed it takes 226 ms, essentially
 * all of it the Argon2 hash. These assertions exist because the symptom of a regression is a
 * slowdown, never a failure, and the cost grows with the table.
 */

const CONTEXT_HELPERS = ["current_user_id", "current_org_id", "is_system_actor"] as const;

describe("RLS planner safety", () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    await ensureTestInfra();
    resetConfigCache();
    prisma = createPrismaClient(loadConfig().DATABASE_URL);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  test("security-context helpers are STABLE, not VOLATILE", async () => {
    const rows = await prisma.$queryRawUnsafe<Array<{ proname: string; volatility: string }>>(
      // `provolatile` is Postgres's internal "char" type, which the driver adapter cannot map;
      // cast it to text so the result crosses the boundary.
      `SELECT p.proname, p.provolatile::text AS volatility
         FROM pg_proc p
         JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'app_security'
          AND p.proname = ANY($1::text[])
        ORDER BY p.proname`,
      [...CONTEXT_HELPERS],
    );

    expect(rows.map((row) => row.proname).sort()).toEqual([...CONTEXT_HELPERS].sort());
    for (const row of rows) {
      // 's' = STABLE. 'v' would reintroduce per-row evaluation across every policy.
      expect({ helper: row.proname, volatility: row.volatility }).toEqual({
        helper: row.proname,
        volatility: "s",
      });
    }
  });

  test("citext equality is LEAKPROOF so citext lookups can use their indexes", async () => {
    const rows = await prisma.$queryRawUnsafe<Array<{ leakproof: boolean }>>(
      `SELECT proleakproof AS leakproof
         FROM pg_proc
        WHERE proname = 'citext_eq' AND pronargs = 2`,
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]!.leakproof).toBe(true);
  });

  test("a unique email lookup plans as an index scan, not a sequential scan", async () => {
    // The property that actually matters. Asserting the plan rather than a duration keeps this
    // meaningful on a small fixture database and free of timing flake — a seq scan on a
    // hundred-row table is fast and still wrong.
    const plan = await explainAsSystemActor(
      prisma,
      `SELECT id FROM users WHERE email = 'planner-safety-probe@example.com'`,
    );

    expect(plan).toContain("Index Scan");
    expect(plan).not.toContain("Seq Scan");
  });

  test("the policy predicate is not re-evaluated per row", async () => {
    // With STABLE helpers the `is_superadmin()` subquery is hoisted and runs once. If it
    // regressed to per-row it would read the whole table repeatedly, which shows up as buffer
    // hits far larger than the table itself rather than as a wrong answer.
    const plan = await explainAsSystemActor(
      prisma,
      `SELECT id FROM users WHERE email = 'planner-safety-probe@example.com'`,
      { buffers: true },
    );

    const hits = [...plan.matchAll(/shared hit=(\d+)/g)].map((m) => Number(m[1]));
    expect(hits.length).toBeGreaterThan(0);
    // An index lookup touches a handful of pages. The regressed plan touched 583,370.
    expect(Math.max(...hits)).toBeLessThan(1_000);
  });
});

/**
 * Runs EXPLAIN inside a transaction carrying a system-actor context.
 *
 * The context has to be transaction-local (`set_config(..., true)`) exactly as the application
 * sets it, or the plan under test would not be the plan the application gets.
 */
async function explainAsSystemActor(
  prisma: PrismaClient,
  sql: string,
  options: { buffers?: boolean } = {},
): Promise<string> {
  const analyze = options.buffers ? "ANALYZE, BUFFERS, " : "ANALYZE, ";
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`SELECT set_config('app.system_actor', 'true', true)`);
    const rows = await tx.$queryRawUnsafe<Array<Record<string, string>>>(
      `EXPLAIN (${analyze}COSTS OFF) ${sql}`,
    );
    return rows.map((row) => Object.values(row)[0] ?? "").join("\n");
  });
}
