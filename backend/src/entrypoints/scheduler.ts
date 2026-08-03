/**
 * Recurring reconciliation scheduler: media expiry, outbox gauges, challenge boundaries,
 * account pseudonymization, and the configured retention schedule (§20.3).
 */
import "dotenv/config";
// Identifies this process in every log line (§22.1).
process.env.IMP_PROCESS_ROLE ??= "scheduler";
import { createContainer } from "../composition-root/container";
import { ReconciliationScheduler } from "../infrastructure/scheduler/ReconciliationScheduler";
import { startOpsServer } from "../infrastructure/observability/opsServer";

async function main() {
  const container = createContainer();
  const { config, logger, prisma, reconcileChallengeSchedule, metrics } =
    container;

  const scheduler = new ReconciliationScheduler(
    prisma,
    logger,
    metrics,
    reconcileChallengeSchedule,
    { intervalMs: config.SCHEDULER_INTERVAL_MS },
    {
      retention: container.retentionStore,
      retentionPolicy: container.retentionPolicy,
      pseudonymizeUser: container.pseudonymizeUser,
    },
  );
  scheduler.start();

  let draining = false;
  const ops = startOpsServer({
    service: "scheduler",
    port: config.SCHEDULER_OPS_PORT,
    logger,
    metrics,
    isDraining: () => draining,
    // Reconciliation is entirely database work; it does not require Redis (§22.3).
    checkReadiness: async () => {
      const db = await Promise.allSettled([prisma.$queryRaw`SELECT 1`]);
      const details = { database: db[0]!.status === "fulfilled" };
      return { ready: details.database, details };
    },
  });

  logger.info(
    {
      service: "scheduler",
      env: config.NODE_ENV,
      intervalMs: config.SCHEDULER_INTERVAL_MS,
    },
    "Reconciliation scheduler running",
  );

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    draining = true;
    logger.info({ signal }, "Scheduler shutting down");
    await scheduler.stop();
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
