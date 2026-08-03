import {
  containsSensitiveTelemetryProperty,
  telemetryEventSchema,
} from "@/lib/telemetry/events";
import { describe, expect, it } from "vitest";

describe("privacy-safe telemetry contract", () => {
  it("accepts bounded allowlisted events", () => {
    expect(
      telemetryEventSchema.safeParse({
        name: "graphql_operation",
        occurredAt: new Date().toISOString(),
        properties: { operationName: "MyWork", durationMs: 42 },
      }).success,
    ).toBe(true);
  });

  it("rejects unknown names and sensitive property keys", () => {
    expect(
      telemetryEventSchema.safeParse({
        name: "arbitrary",
        occurredAt: new Date().toISOString(),
      }).success,
    ).toBe(false);
    expect(
      containsSensitiveTelemetryProperty({
        resetGrant: "must-not-be-recorded",
      }),
    ).toBe(true);
    expect(
      containsSensitiveTelemetryProperty({
        verificationCode: "000001",
      }),
    ).toBe(true);
  });
});
