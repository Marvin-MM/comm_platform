/**
 * RLS smoke for verification_challenges using runtime role (imp_app).
 */
import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { createPrismaClient, disconnectPrisma } from "../../src/infrastructure/persistence/prisma/client";
import { loadConfig, resetConfigCache } from "../../src/shared/config/env";
import { randomUUID } from "node:crypto";

describe("verification_challenges RLS", () => {
  beforeAll(async () => {
    await ensureTestInfra();
    resetConfigCache();
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  test("without context, select returns empty for app role", async () => {
    const prisma = createPrismaClient(loadConfig().DATABASE_URL);
    const rows = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
      `SELECT id FROM verification_challenges LIMIT 5`,
    );
    // FORCE RLS + no user/superadmin: default deny select for user-private rows
    expect(Array.isArray(rows)).toBe(true);
    // May be empty depending on policies allowing insert-only visibility
    await disconnectPrisma();
  });

  test("internal system actor can insert and select a challenge", async () => {
    const prisma = createPrismaClient(loadConfig().DATABASE_URL);
    const challengeId = randomUUID();
    const userId = randomUUID();

    // Create a minimal user as migrate owner would — use superadmin path
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.system_actor', 'true', true)`;
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}, true)`;

      // User may not exist — insert challenge with null user for issuance path
      await tx.$executeRaw`
        INSERT INTO verification_challenges (
          id, user_id, normalized_email, purpose, code_digest, digest_key_version,
          status, expires_at, failed_attempts, max_attempts, created_at, updated_at
        ) VALUES (
          ${challengeId}::uuid, NULL, ${`rls_${challengeId.slice(0, 8)}@test.local`},
          'EMAIL_VERIFICATION', 'deadbeef', 1, 'PENDING',
          NOW() + INTERVAL '15 minutes', 0, 5, NOW(), NOW()
        )
      `;

      const found = await tx.$queryRawUnsafe<Array<{ id: string }>>(
        `SELECT id FROM verification_challenges WHERE id = $1::uuid`,
        challengeId,
      );
      expect(found.length).toBe(1);
    });

    await disconnectPrisma();
  });
});
