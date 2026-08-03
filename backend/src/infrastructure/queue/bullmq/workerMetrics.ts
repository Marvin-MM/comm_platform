import type { Queue, Worker } from "bullmq";
import type { Metrics } from "../../../domain/shared-kernel/ports/Metrics";
import type { Logger } from "../../../shared/logging/logger";
import { METRICS } from "../../observability/metricNames";

/**
 * Attaches the §22.2 worker metrics to a BullMQ worker: job outcomes, attempt counts,
 * failures by reason, and processing time.
 *
 * The queue name is the only label, which is a small fixed set. Job ids are deliberately not
 * labelled — they are unbounded (§22.1).
 */
export function instrumentWorker(
  worker: Worker,
  metrics: Metrics,
  logger: Logger,
): void {
  const queue = worker.name;

  worker.on("active", () => {
    metrics.inc(METRICS.queueJobAttemptsTotal, { queue });
  });

  worker.on("completed", (job) => {
    metrics.inc(METRICS.queueJobTotal, { queue, result: "completed" });
    const duration = jobDurationMs(job);
    if (duration !== null) {
      metrics.observe(METRICS.workerProcessingDurationMs, duration, { queue });
    }
  });

  worker.on("failed", (job, err) => {
    const exhausted =
      job !== undefined && job.attemptsMade >= (job.opts.attempts ?? 1);
    metrics.inc(METRICS.queueJobTotal, {
      queue,
      result: exhausted ? "dead_lettered" : "failed",
    });
    metrics.inc(METRICS.queueJobFailuresTotal, {
      queue,
      // Bounded: the error's class name, never its message, which can embed identifiers.
      reason: err instanceof Error ? err.name : "unknown",
    });
    const duration = jobDurationMs(job);
    if (duration !== null) {
      metrics.observe(METRICS.workerProcessingDurationMs, duration, { queue });
    }
    if (exhausted) {
      logger.error(
        { queue, jobId: job?.id, attempts: job?.attemptsMade },
        "Queue job dead-lettered after exhausting retries",
      );
    }
  });

  worker.on("stalled", () => {
    metrics.inc(METRICS.queueJobTotal, { queue, result: "stalled" });
  });
}

function jobDurationMs(job: { processedOn?: number | null; finishedOn?: number | null } | undefined): number | null {
  if (!job?.processedOn) return null;
  const finished = job.finishedOn ?? Date.now();
  return Math.max(0, finished - job.processedOn);
}

/**
 * Samples queue depth and the age of the oldest waiting job (§22.2).
 *
 * Backlog depth alone does not distinguish "busy but keeping up" from "stuck": a queue can
 * hold few jobs that are all very old. Age is what actually signals a stall, so both are
 * exported.
 */
export async function sampleQueueDepth(
  queues: ReadonlyArray<Queue>,
  metrics: Metrics,
  logger: Logger,
): Promise<void> {
  for (const queue of queues) {
    try {
      const counts = await queue.getJobCounts(
        "waiting",
        "active",
        "delayed",
        "failed",
        "completed",
      );
      for (const [state, count] of Object.entries(counts)) {
        metrics.setGauge(METRICS.queueDepth, Number(count ?? 0), {
          queue: queue.name,
          state,
        });
      }

      // `getJobs` returns newest-first for waiting jobs, so the oldest is at the end of a
      // bounded window rather than requiring a full scan.
      const waiting = await queue.getJobs(["waiting"], 0, 0);
      const oldest = waiting[0];
      if (oldest?.timestamp) {
        metrics.observe(
          METRICS.queueJobAgeSeconds,
          Math.max(0, (Date.now() - oldest.timestamp) / 1000),
          { queue: queue.name },
        );
      }
    } catch (error) {
      // A metrics sample must never take a worker down.
      logger.warn(
        { err: error instanceof Error ? error.message : "unknown", queue: queue.name },
        "Queue depth sample failed",
      );
    }
  }
}
