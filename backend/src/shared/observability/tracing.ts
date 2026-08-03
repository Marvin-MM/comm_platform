import type { AppConfig } from "../config/env";
import type { Logger } from "../logging/logger";

/**
 * OpenTelemetry bootstrap. Enabled only when OTEL_ENABLED=true.
 * Uses NodeSDK + OTLP HTTP exporter (well-established, actively maintained).
 */
export async function initTracing(config: AppConfig, logger: Logger): Promise<void> {
  if (!config.OTEL_ENABLED) {
    logger.info("OpenTelemetry disabled");
    return;
  }

  const { NodeSDK } = await import("@opentelemetry/sdk-node");
  const { getNodeAutoInstrumentations } = await import(
    "@opentelemetry/auto-instrumentations-node"
  );
  const { OTLPTraceExporter } = await import("@opentelemetry/exporter-trace-otlp-http");

  const sdk = new NodeSDK({
    serviceName: config.OTEL_SERVICE_NAME,
    traceExporter: new OTLPTraceExporter({
      url: config.OTEL_EXPORTER_OTLP_ENDPOINT || undefined,
    }),
    instrumentations: [getNodeAutoInstrumentations()],
  });

  await sdk.start();
  logger.info({ endpoint: config.OTEL_EXPORTER_OTLP_ENDPOINT }, "OpenTelemetry started");

  const shutdown = async () => {
    await sdk.shutdown();
  };
  process.on("SIGTERM", () => {
    void shutdown();
  });
  process.on("SIGINT", () => {
    void shutdown();
  });
}
