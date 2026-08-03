import pino from "pino";
import type { AppConfig } from "../config/env";

export type Logger = pino.Logger;

/**
 * Structured logger (§22.1).
 *
 * `service` identifies the *process*, not the deployment. Every entrypoint previously
 * inherited `OTEL_SERVICE_NAME`, so log lines from the scheduler, the outbox dispatcher and
 * the queue worker all claimed to come from the API — which makes correlating an incident to
 * the process that caused it impossible. `IMP_PROCESS_ROLE` is set by each entrypoint before
 * the container is built.
 */
export function createLogger(config: AppConfig): Logger {
  const isDev = config.NODE_ENV === "development";
  const processRole = process.env.IMP_PROCESS_ROLE?.trim();
  return pino({
    level: config.LOG_LEVEL,
    base: {
      service: config.OTEL_SERVICE_NAME,
      ...(processRole ? { process: processRole } : {}),
    },
    transport: isDev
      ? {
          target: "pino-pretty",
          options: { colorize: true, translateTime: "SYS:standard" },
        }
      : undefined,
  });
}
