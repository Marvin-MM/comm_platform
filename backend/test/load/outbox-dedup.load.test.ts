import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { asPrismaTx } from "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork";
import { OutboxEventTypes } from "../../src/domain/shared-kernel/ports/OutboxWriter";
import { ensureTestInfra } from "../helpers/ensureInfra";

describe("outbox deduplication contention", () => {
  let container: AppContainer;

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
  });

  afterAll(async () => {
    await container?.dispose().catch(() => undefined);
  });

  test("concurrent appends with the same dedupe key create one durable event", async () => {
    const aggregateId = container.idGenerator.generate();
    const deduplicationKey = `load-outbox-dedupe:${aggregateId}`;

    await Promise.all(
      Array.from({ length: 25 }, () =>
        container.unitOfWork.run(
          {
            userId: null,
            orgId: null,
            isSuperadmin: false,
            systemActor: true,
          },
          (tx) =>
            container.outboxWriter.append(
              {
                eventType: OutboxEventTypes.DOMAIN_EVENT,
                aggregateType: "load-test",
                aggregateId,
                deduplicationKey,
                payload: { type: "load.outbox.dedupe" },
              },
              tx,
            ),
        ),
      ),
    );

    const count = await container.unitOfWork.run(
      {
        userId: null,
        orgId: null,
        isSuperadmin: false,
        systemActor: true,
      },
      async (tx) =>
        asPrismaTx(tx).outboxEvent.count({
          where: { deduplicationKey },
        }),
    );

    expect(count).toBe(1);
  });
});
