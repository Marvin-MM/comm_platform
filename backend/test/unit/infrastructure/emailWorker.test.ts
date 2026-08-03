import { describe, expect, test } from "bun:test";
import { emailIdempotencyKey } from "../../../src/infrastructure/queue/bullmq/workers/emailWorker";

describe("email worker idempotency", () => {
  test("derives a stable provider key from the deterministic BullMQ job id", () => {
    expect(emailIdempotencyKey("outbox-123")).toBe(
      "innovation-platform:email:outbox-123",
    );
    expect(emailIdempotencyKey("outbox-123")).toBe(
      emailIdempotencyKey("outbox-123"),
    );
  });

  test("refuses sends without a durable job id", () => {
    expect(() => emailIdempotencyKey(undefined)).toThrow();
  });
});
