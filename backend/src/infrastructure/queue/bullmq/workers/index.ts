import "dotenv/config";
import { createContainer } from "../../../../composition-root/container";
import { createEmailWorker } from "./emailWorker";
import { createDomainEventsWorker } from "./domainEventsWorker";
import { createChallengeScheduleWorker } from "./challengeScheduleWorker";
import { Queue } from "bullmq";
import {
  instrumentWorker,
  sampleQueueDepth,
} from "../workerMetrics";
import { startOpsServer } from "../../../observability/opsServer";
import { EMAIL_QUEUE_NAME } from "../producers/EmailJobProducer";
import { DOMAIN_EVENTS_QUEUE } from "../producers/EventJobProducer";
import { CHALLENGE_SCHEDULE_QUEUE } from "../ChallengeScheduleQueue";

async function main() {
  const container = createContainer();
  const { config, logger, queueConnection, reconcileChallengeSchedule, metrics } =
    container;

  const emailWorker = createEmailWorker(
    queueConnection,
    config,
    logger,
    container.emailDeliverySecretStore,
    metrics,
    container.captureEmailSender ?? undefined,
  );
  // Email for exports: use Resend adapter directly in worker (already async path)
  const { ResendEmailSender } = await import(
    "../../../email/resend-adapter/ResendEmailSender"
  );
  const resendDirect =
    container.captureEmailSender ??
    new ResendEmailSender(config.RESEND_API_KEY, config.EMAIL_FROM, logger);

  const eventsWorker = createDomainEventsWorker(
    queueConnection,
    logger,
    container.recomputeLeaderboard,
    {
      email: resendDirect,
      users: container.userRepository,
      submissions: container.submissionRepository,
      uow: container.unitOfWork,
      statusStore: container.exportJobStatusStore,
      statusTtlSeconds: config.EXPORT_STATUS_TTL_SECONDS,
    },
    container.realtimePubSub,
    container.cache,
    container.imageStorage,
    metrics,
    container.notificationFanout,
  );
  const challengeWorker = createChallengeScheduleWorker(
    queueConnection,
    reconcileChallengeSchedule,
    logger,
  );

  for (const worker of [emailWorker, eventsWorker, challengeWorker]) {
    instrumentWorker(worker, metrics, logger);
  }

  // Read-only handles used solely for depth and age sampling; the producers own writes.
  const observedQueues = [
    EMAIL_QUEUE_NAME,
    DOMAIN_EVENTS_QUEUE,
    CHALLENGE_SCHEDULE_QUEUE,
  ].map((name) => new Queue(name, { connection: queueConnection }));

  let draining = false;
  const ops = startOpsServer({
    service: "queue-worker",
    port: config.QUEUE_WORKER_OPS_PORT,
    logger,
    metrics,
    isDraining: () => draining,
    // Unlike the API, this process cannot do anything useful without the queue, so queue
    // Redis is a hard readiness dependency here (§22.3).
    checkReadiness: async () => {
      const [db, queue] = await Promise.allSettled([
        container.prisma.$queryRaw`SELECT 1`,
        container.queueRedis.ping(),
      ]);
      const details = {
        database: db.status === "fulfilled",
        queueRedis: queue.status === "fulfilled" && queue.value === "PONG",
      };
      return { ready: Object.values(details).every(Boolean), details };
    },
  });

  // Depth and age are pull-style facts, so sample them on a slow timer rather than reacting
  // to every job event.
  const depthTimer = setInterval(() => {
    void sampleQueueDepth(observedQueues, metrics, logger);
  }, 15_000);
  void sampleQueueDepth(observedQueues, metrics, logger);

  emailWorker.on("failed", (job, err) => {
    logger.error(
      { jobId: job?.id, err, attempts: job?.attemptsMade },
      "Email job failed",
    );
    if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
      logger.error(
        { jobId: job.id, attempts: job.attemptsMade },
        "Email job dead-lettered after exhausting retries",
      );
    }
  });

  eventsWorker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, err }, "Domain event job failed");
  });

  challengeWorker.on("failed", (job, err) => {
    logger.error(
      { jobId: job?.id, err },
      "Challenge schedule reconciliation job failed",
    );
  });

  logger.info(
    "BullMQ workers started (email, domain-events, challenge-schedule)",
  );

  const shutdown = async () => {
    // Fail readiness before draining so orchestration stops routing here first.
    draining = true;
    clearInterval(depthTimer);
    await emailWorker.close();
    await eventsWorker.close();
    await challengeWorker.close();
    await Promise.all(observedQueues.map((q) => q.close().catch(() => undefined)));
    await ops?.stop().catch(() => undefined);
    await container.dispose();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
