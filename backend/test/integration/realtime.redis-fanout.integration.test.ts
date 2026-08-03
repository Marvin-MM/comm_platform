import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import Redis from "ioredis";
import { RedisRealtimePubSub } from "../../src/infrastructure/realtime/RedisRealtimePubSub";
import { challengeRealtimeChannel } from "../../src/domain/shared-kernel/ports/RealtimePubSub";
import { loadConfig, resetConfigCache } from "../../src/shared/config/env";
import { ensureTestInfra } from "../helpers/ensureInfra";

describe("Redis realtime pubsub", () => {
  const clients: Redis[] = [];

  beforeAll(async () => {
    await ensureTestInfra();
  });

  afterAll(async () => {
    await Promise.all(clients.map((client) => client.quit().catch(() => undefined)));
  });

  function redis(): Redis {
    resetConfigCache();
    const client = new Redis(loadConfig().REDIS_REALTIME_URL, {
      maxRetriesPerRequest: 1,
      family: 4,
    });
    clients.push(client);
    return client;
  }

  test("fan-out reaches a subscriber owned by another adapter instance", async () => {
    const publisherA = redis();
    const subscriberA = redis();
    const publisherB = redis();
    const subscriberB = redis();
    const pubsubA = new RedisRealtimePubSub(publisherA, subscriberA);
    const pubsubB = new RedisRealtimePubSub(publisherB, subscriberB);
    const channel = challengeRealtimeChannel("11111111-1111-4111-8111-111111111111");
    const iterator = pubsubB.subscribe(channel);

    await Bun.sleep(100);
    await pubsubA.publish(channel, {
      type: "results.snapshot.published",
      orgId: "22222222-2222-4222-8222-222222222222",
      challengeId: "11111111-1111-4111-8111-111111111111",
      entityType: "ResultSnapshot",
      entityId: "33333333-3333-4333-8333-333333333333",
      occurredAt: new Date("2026-07-26T00:00:00Z").toISOString(),
    });

    const received = await Promise.race([
      iterator.next(),
      Bun.sleep(2_000).then(() => ({ done: true as const, value: undefined })),
    ]);
    expect(received.done).toBe(false);
    expect(received.value?.type).toBe("results.snapshot.published");
    const firstSequence = Number(received.value?.sequence);
    expect(Number.isSafeInteger(firstSequence)).toBe(true);

    await pubsubA.publish(channel, {
      type: "results.snapshot.corrected",
      challengeId: "11111111-1111-4111-8111-111111111111",
      occurredAt: new Date("2026-07-26T00:00:01Z").toISOString(),
    });
    const second = await Promise.race([
      iterator.next(),
      Bun.sleep(2_000).then(() => ({ done: true as const, value: undefined })),
    ]);
    expect(second.done).toBe(false);
    expect(Number(second.value?.sequence)).toBe(firstSequence + 1);

    await iterator.return?.();
    await pubsubA.dispose();
    await pubsubB.dispose();
  });
});
