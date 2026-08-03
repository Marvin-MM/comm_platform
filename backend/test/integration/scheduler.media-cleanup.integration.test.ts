import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createContainer } from "../../src/composition-root/container";
import { ReconciliationScheduler } from "../../src/infrastructure/scheduler/ReconciliationScheduler";
import { asPrismaTx } from "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork";
import { resetConfigCache } from "../../src/shared/config/env";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";

describe("media cleanup reconciliation", () => {
  let container: ReturnType<typeof createContainer>;

  beforeAll(async () => {
    await ensureTestInfra();
    resetConfigCache();
    container = createContainer();
  });

  afterAll(async () => {
    await container?.dispose().catch(() => undefined);
  });

  test("expires an intent and writes one deduplicated cleanup event", async () => {
    const userId = container.idGenerator.generate();
    const intentId = container.idGenerator.generate();
    const publicId = `test/expired/${intentId}`;

    await withMigrationOwnerTransaction(async (tx) => {
      const db = asPrismaTx(tx);
      await db.user.create({
        data: {
          id: userId,
          email: `scheduler-${userId}@example.test`,
          displayName: "Scheduler Fixture",
        },
      });
      await db.mediaUploadIntent.create({
        data: {
          id: intentId,
          userId,
          purpose: "SUBMISSION_SCREENSHOT",
          targetEntityType: "Submission",
          cloudinaryPublicId: publicId,
          maximumBytes: 1_000_000,
          expiresAt: new Date("2000-01-01T00:00:00.000Z"),
        },
      });
    });

    const scheduler = new ReconciliationScheduler(
      container.prisma,
      container.logger,
      container.metrics,
      container.reconcileChallengeSchedule,
      { intervalMs: 60_000 },
      {
        retention: container.retentionStore,
        retentionPolicy: container.retentionPolicy,
        pseudonymizeUser: container.pseudonymizeUser,
      },
    );

    await scheduler.tick();
    await scheduler.tick();

    const result = await systemTransaction(async (db) => ({
      intent: await db.mediaUploadIntent.findUnique({ where: { id: intentId } }),
      events: await db.outboxEvent.findMany({
        where: { deduplicationKey: `media.cleanup:intent:${intentId}` },
      }),
    }));

    expect(result.intent?.status).toBe("EXPIRED");
    expect(result.events).toHaveLength(1);
    expect(result.events[0]?.eventType).toBe("media.cleanup.requested");

    await withMigrationOwnerTransaction(async (tx) => {
      const db = asPrismaTx(tx);
      await db.outboxEvent.deleteMany({
        where: { deduplicationKey: `media.cleanup:intent:${intentId}` },
      });
      await db.mediaUploadIntent.deleteMany({ where: { id: intentId } });
      await db.user.deleteMany({ where: { id: userId } });
    });
  });

  test("reconciles a due boundary without persisting derived phase", async () => {
    const userId = container.idGenerator.generate();
    const orgId = container.idGenerator.generate();
    const challengeId = container.idGenerator.generate();

    await withMigrationOwnerTransaction(async (tx) => {
      const db = asPrismaTx(tx);
      await db.user.create({
        data: {
          id: userId,
          email: `transition-${userId}@example.test`,
          displayName: "Transition Fixture",
        },
      });
      await db.organization.create({
        data: {
          id: orgId,
          name: "Transition Fixture",
          slug: `transition-${orgId}`,
          status: "ACTIVE",
          createdByUserId: userId,
        },
      });
      await db.challenge.create({
        data: {
          id: challengeId,
          orgId,
          title: "Due challenge",
          slug: "due-challenge",
          administrativeStatus: "PUBLISHED",
          startsAt: new Date("2000-01-01T00:00:00.000Z"),
          submissionDeadline: new Date("2999-01-01T00:00:00.000Z"),
        },
      });
    });

    const scheduler = new ReconciliationScheduler(
      container.prisma,
      container.logger,
      container.metrics,
      container.reconcileChallengeSchedule,
      { intervalMs: 60_000, challengeTransitionBatch: 500 },
      {
        retention: container.retentionStore,
        retentionPolicy: container.retentionPolicy,
        pseudonymizeUser: container.pseudonymizeUser,
      },
    );
    await scheduler.tick();

    const result = await systemTransaction(async (db) => ({
      challenge: await db.challenge.findUnique({ where: { id: challengeId } }),
      events: await db.outboxEvent.findMany({
        where: {
          deduplicationKey: {
            startsWith: `challenge.schedule.reconciled:${challengeId}:STARTS_AT:`,
          },
        },
      }),
    }));
    expect(result.challenge?.version).toBe(1);
    expect(result.events).toHaveLength(1);
    expect(result.events[0]?.payload).toMatchObject({
      operationalPhase: "REGISTRATION_OPEN",
    });

    await withMigrationOwnerTransaction(async (tx) => {
      const db = asPrismaTx(tx);
      await db.organization.deleteMany({ where: { id: orgId } });
      await db.user.deleteMany({ where: { id: userId } });
    });
  });

  function systemTransaction<T>(
    operation: (db: ReturnType<typeof asPrismaTx>) => Promise<T>,
  ): Promise<T> {
    return container.unitOfWork.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      (tx) => operation(asPrismaTx(tx)),
    );
  }
});
