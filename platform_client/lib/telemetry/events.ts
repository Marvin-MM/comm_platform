import { z } from "zod";

export const telemetryEventNames = [
  "route_performance",
  "graphql_operation",
  "mutation_failure",
  "upload_failure",
  "realtime_degraded",
  "session_expired",
  "version_conflict",
  "error_boundary",
] as const;

const scalar = z.union([
  z.string().max(200),
  z.number().finite(),
  z.boolean(),
  z.null(),
]);

export const telemetryEventSchema = z.object({
  name: z.enum(telemetryEventNames),
  occurredAt: z.string().datetime(),
  correlationId: z.string().max(128).optional(),
  properties: z.record(z.string().max(64), scalar).default({}),
});

const SENSITIVE_PROPERTY = /password|token|secret|code|grant|cookie|email|content|description|variables/i;

export function containsSensitiveTelemetryProperty(
  properties: Record<string, unknown>,
) {
  return Object.keys(properties).some((key) =>
    SENSITIVE_PROPERTY.test(key),
  );
}
