/**
 * Outbox dispatcher process — claims PENDING outbox rows and enqueues BullMQ jobs.
 */
import "dotenv/config";
// Identifies this process in every log line (§22.1).
process.env.IMP_PROCESS_ROLE ??= "outbox-worker";
import { createContainer } from "../composition-root/container";
import { OutboxDispatcher } from "../infrastructure/outbox/OutboxDispatcher";
import { startOpsServer } from "../infrastructure/observability/opsServer";

async function main() {
  const container = createContainer();
  const { config, logger, prisma, queueConnection, metrics } = container;

  const dispatcher = new OutboxDispatcher(prisma, queueConnection, logger, {
    batchSize: 25,
    pollIntervalMs: 750,
    leaseSeconds: 90,
    metrics,
  });
  dispatcher.start();

  let draining = false;
  const ops = startOpsServer({
    service: "outbox-worker",
    port: config.OUTBOX_WORKER_OPS_PORT,
    logger,
    metrics,
    isDraining: () => draining,
    // The dispatcher's whole job is moving rows from Postgres to the queue, so it is not
    // ready without both. Cache and realtime Redis are irrelevant to it (§22.3).
    checkReadiness: async () => {
      const [db, queue] = await Promise.allSettled([
        prisma.$queryRaw`SELECT 1`,
        container.queueRedis.ping(),
      ]);
      const details = {
        database: db.status === "fulfilled",
        queueRedis: queue.status === "fulfilled" && queue.value === "PONG",
      };
      return { ready: Object.values(details).every(Boolean), details };
    },
  });

  logger.info(
    {
      service: "outbox-worker",
      env: config.NODE_ENV,
    },
    "Outbox dispatcher running",
  );

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    // Fail readiness first so orchestration stops routing to this replica while in-flight
    // work drains.
    draining = true;
    logger.info({ signal }, "Outbox worker shutting down");
    await dispatcher.stop();
    await ops?.stop().catch(() => undefined);
    await container.dispose();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
