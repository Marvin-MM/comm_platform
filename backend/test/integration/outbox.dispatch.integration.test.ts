/**
 * Integration: business outbox row is claimed and marked PUBLISHED by dispatcher.
 * Requires Postgres + Redis queue.
 */
import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { Queue } from "bullmq";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { createContainer } from "../../src/composition-root/container";
import { OutboxDispatcher } from "../../src/infrastructure/outbox/OutboxDispatcher";
import { OutboxEventTypes } from "../../src/domain/shared-kernel/ports/OutboxWriter";
import { resetConfigCache } from "../../src/shared/config/env";
import { CHALLENGE_SCHEDULE_QUEUE } from "../../src/infrastructure/queue/bullmq/ChallengeScheduleQueue";
import { DOMAIN_EVENTS_QUEUE } from "../../src/infrastructure/queue/bullmq/producers/EventJobProducer";

describe("outbox dispatcher integration", () => {
  let container: ReturnType<typeof createContainer>;
  let dispatcher: OutboxDispatcher;

  beforeAll(async () => {
    await ensureTestInfra();
    resetConfigCache();
    container = createContainer();
    dispatcher = new OutboxDispatcher(
      container.prisma,
      container.queueConnection,
      container.logger,
      { batchSize: 10, pollIntervalMs: 50_000, leaseSeconds: 30 },
    );
  });

  afterAll(async () => {
    await dispatcher?.stop().catch(() => undefined);
    await container?.dispose().catch(() => undefined);
  });

  test("append + tick publishes email.send and marks PUBLISHED", async () => {
    const id = container.idGenerator.generate();
    await container.unitOfWork.run(
      {
        userId: null,
        orgId: null,
        isSuperadmin: false,
        systemActor: true,
      },
      async (tx) => {
        // Use writer with forced id via raw — writer generates id; capture via query after
        await container.outboxWriter.append(
          {
            eventType: OutboxEventTypes.EMAIL_SEND,
            aggregateType: "test",
            aggregateId: id,
            payload: {
              to: "outbox-test@example.com",
              subject: "outbox integration",
              html: "<p>hi</p>",
              text: "hi",
              tags: [{ name: "type", value: "test" }],
            },
            deduplicationKey: `test-outbox-${id}`,
            availableAt: new Date("2000-01-01T00:00:00.000Z"),
          },
          tx,
        );
      },
    );

    const pending = await container.unitOfWork.run(
      {
        userId: null,
        orgId: null,
        isSuperadmin: false,
        systemActor: true,
      },
      async (tx) => {
        const { asPrismaTx } = await import(
          "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork"
        );
        return asPrismaTx(tx).outboxEvent.findMany({
          where: {
            eventType: OutboxEventTypes.EMAIL_SEND,
            status: "PENDING",
            deduplicationKey: `test-outbox-${id}`,
          },
        });
      },
    );
    expect(pending.length).toBe(1);

    await dispatcher.tick();

    const after = await container.unitOfWork.run(
      {
        userId: null,
        orgId: null,
        isSuperadmin: false,
        systemActor: true,
      },
      async (tx) => {
        const { asPrismaTx } = await import(
          "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork"
        );
        return asPrismaTx(tx).outboxEvent.findFirst({
          where: { deduplicationKey: `test-outbox-${id}` },
        });
      },
    );
    expect(after?.status).toBe("PUBLISHED");
    expect(after?.publishedAt ?? after?.deliveredAt).toBeTruthy();
  });

  test("challenge schedule and cache invalidation events are queued after commit", async () => {
    const challengeId = container.idGenerator.generate();
    const orgId = container.idGenerator.generate();
    const scheduleKey = `test-schedule-${challengeId}`;
    const cacheKey = `test-cache-${challengeId}`;
    await container.unitOfWork.run(
      {
        userId: null,
        orgId: null,
        isSuperadmin: false,
        systemActor: true,
      },
      async (tx) => {
        await container.outboxWriter.append(
          {
            eventType: OutboxEventTypes.CHALLENGE_SCHEDULE_BOUNDARY,
            aggregateType: "Challenge",
            aggregateId: challengeId,
            payload: {
              challengeId,
              orgId,
              boundary: "SUBMISSION_DEADLINE",
              runAt: new Date(Date.now() + 60_000).toISOString(),
              scheduleVersion: 7,
            },
            deduplicationKey: scheduleKey,
            availableAt: new Date("1999-01-01T00:00:00.000Z"),
          },
          tx,
        );
        await container.outboxWriter.append(
          {
            eventType: OutboxEventTypes.CACHE_INVALIDATE,
            aggregateType: "Challenge",
            aggregateId: challengeId,
            payload: {
              scope: "public",
              prefixes: ["public:challenges:"],
              reason: "test",
            },
            deduplicationKey: cacheKey,
            availableAt: new Date("1999-01-01T00:00:00.000Z"),
          },
          tx,
        );
      },
    );

    let publishedCount = 0;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await dispatcher.tick();
      publishedCount = await container.unitOfWork.run(
        {
          userId: null,
          orgId: null,
          isSuperadmin: false,
          systemActor: true,
        },
        async (tx) => {
          const { asPrismaTx } = await import(
            "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork"
          );
          return asPrismaTx(tx).outboxEvent.count({
            where: {
              deduplicationKey: { in: [scheduleKey, cacheKey] },
              status: "PUBLISHED",
            },
          });
        },
      );
      if (publishedCount === 2) break;
    }
    expect(publishedCount).toBe(2);

    const challengeQueue = new Queue(CHALLENGE_SCHEDULE_QUEUE, {
      connection: container.queueConnection,
    });
    const domainQueue = new Queue(DOMAIN_EVENTS_QUEUE, {
      connection: container.queueConnection,
    });
    try {
      const scheduleJob = await challengeQueue.getJob(
        `chal-${challengeId}-SUBMISSION_DEADLINE`,
      );
      expect(scheduleJob?.data.scheduleVersion).toBe(7);
      expect(scheduleJob?.data.challengeId).toBe(challengeId);

      const outboxRows = await container.unitOfWork.run(
        {
          userId: null,
          orgId: null,
          isSuperadmin: false,
          systemActor: true,
        },
        async (tx) => {
          const { asPrismaTx } = await import(
            "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork"
          );
          return asPrismaTx(tx).outboxEvent.findMany({
            where: { deduplicationKey: { in: [scheduleKey, cacheKey] } },
          });
        },
      );
      expect(outboxRows.every((row) => row.status === "PUBLISHED")).toBe(true);
      const cacheRow = outboxRows.find((row) => row.deduplicationKey === cacheKey);
      const cacheJob = cacheRow ? await domainQueue.getJob(`outbox-${cacheRow.id}`) : null;
      expect(cacheJob?.name).toBe("cache.invalidate");
      expect(cacheJob?.data.payload.prefixes).toEqual(["public:challenges:"]);
    } finally {
      await Promise.all([challengeQueue.close(), domainQueue.close()]);
    }
  });
});
