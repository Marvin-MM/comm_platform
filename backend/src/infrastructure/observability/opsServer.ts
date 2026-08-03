import type { Metrics } from "../../domain/shared-kernel/ports/Metrics";
import type { Logger } from "../../shared/logging/logger";
import { getPoolStats } from "../persistence/prisma/client";
import { METRICS } from "./metricNames";

export interface OpsServerDependencies {
  readonly service: string;
  readonly port: number;
  readonly logger: Logger;
  readonly metrics: Metrics;
  /**
   * Dependencies this process genuinely needs to do its job.
   *
   * §22.3: readiness must reflect what *this* process requires, not every optional service.
   * The API stays ready during an email outage; the queue worker does not.
   */
  readonly checkReadiness: () => Promise<{
    ready: boolean;
    details: Record<string, boolean>;
  }>;
  /** Reports false once shutdown has begun, so a load balancer stops sending work. */
  readonly isDraining: () => boolean;
}

export interface OpsServer {
  readonly port: number;
  stop(): Promise<void>;
}

/**
 * Health and metrics endpoints for the non-API processes (§22.3).
 *
 * The outbox dispatcher, queue worker and scheduler previously exported nothing: a stalled
 * worker was indistinguishable from an idle one, and none of their metrics could be scraped.
 * Each now serves `/health/live`, `/health/ready` and `/metrics` on its own port.
 *
 * Port 0 disables the server, which keeps tests and one-shot local runs from binding ports.
 */
export function startOpsServer(deps: OpsServerDependencies): OpsServer | null {
  if (deps.port <= 0) {
    deps.logger.info(
      { service: deps.service },
      "Ops endpoints disabled (port 0)",
    );
    return null;
  }

  const startedAt = Date.now();
  deps.metrics.setGauge(METRICS.processUpSince, Math.floor(startedAt / 1000), {
    service: deps.service,
  });

  const server = Bun.serve({
    port: deps.port,
    async fetch(request) {
      const url = new URL(request.url);

      if (url.pathname === "/health/live") {
        // Liveness answers "is the process running", never "are its dependencies up" —
        // otherwise a transient database blip would trigger a restart loop.
        return json({
          status: "ok",
          service: deps.service,
          uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
        });
      }

      if (url.pathname === "/health/ready") {
        if (deps.isDraining()) {
          return json(
            { status: "draining", service: deps.service },
            503,
          );
        }
        try {
          const result = await deps.checkReadiness();
          return json(
            {
              status: result.ready ? "ready" : "not_ready",
              service: deps.service,
              ...result.details,
            },
            result.ready ? 200 : 503,
          );
        } catch (error) {
          deps.logger.error({ err: error }, "Readiness check failed");
          return json({ status: "not_ready", service: deps.service }, 503);
        }
      }

      if (url.pathname === "/metrics") {
        sampleConnectionPool(deps.metrics);
        return new Response(deps.metrics.renderPrometheus(), {
          headers: { "content-type": "text/plain; version=0.0.4; charset=utf-8" },
        });
      }

      return json({ error: "not_found" }, 404);
    },
  });

  deps.logger.info(
    { service: deps.service, port: server.port },
    "Ops endpoints listening",
  );

  return {
    // `Bun.serve` types `port` as optional; it is always assigned once listening, and the
    // configured value is the correct fallback.
    port: server.port ?? deps.port,
    async stop() {
      await server.stop(true);
    },
  };
}

/**
 * Samples pool state at scrape time (§22.2 connection-pool saturation).
 *
 * Sampling on scrape rather than on a timer keeps the numbers aligned with the moment the
 * collector reads them and avoids a background interval in every process.
 */
export function sampleConnectionPool(metrics: Metrics): void {
  const stats = getPoolStats();
  if (!stats) return;
  metrics.setGauge(METRICS.dbConnectionPool, stats.total, { state: "total" });
  metrics.setGauge(METRICS.dbConnectionPool, stats.idle, { state: "idle" });
  metrics.setGauge(METRICS.dbConnectionPool, stats.waiting, { state: "waiting" });
  metrics.setGauge(METRICS.dbConnectionPool, stats.max, { state: "max" });
  metrics.setGauge(
    METRICS.dbConnectionPoolSaturation,
    stats.max > 0 ? stats.total / stats.max : 0,
  );
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}
