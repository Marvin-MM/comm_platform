import { describe, expect, test } from "bun:test";
import { InMemoryMetrics } from "../../../../src/infrastructure/observability/InMemoryMetrics";
import { NoopCaptchaVerifier } from "../../../../src/infrastructure/security/NoopCaptchaVerifier";
import { privacyHash } from "../../../../src/shared/crypto/privacyHash";
import { PreconditionError } from "../../../../src/domain/shared-kernel/errors/DomainError";

describe("InMemoryMetrics", () => {
  test("renders counters and gauges as prometheus text", () => {
    const m = new InMemoryMetrics();
    m.inc("auth_login_total", { status: "success" });
    m.inc("auth_login_total", { status: "success" });
    m.setGauge("outbox_events", 3, { status: "DEAD" });
    m.observe("graphql_duration_ms", 12.5, { op: "login" });
    const text = m.renderPrometheus();
    expect(text).toContain("auth_login_total");
    expect(text).toContain('status="success"');
    expect(text).toContain("outbox_events");
    expect(text).toContain("graphql_duration_ms_count");
    expect(text).toContain("graphql_duration_ms_sum");
  });
});

describe("NoopCaptchaVerifier", () => {
  test("never required and always verifies", async () => {
    const c = new NoopCaptchaVerifier();
    expect(c.required).toBe(false);
    expect(await c.verify(null)).toBe(true);
    expect(await c.verify("anything")).toBe(true);
  });
});

describe("privacyHash", () => {
  test("is stable and null-safe", () => {
    expect(privacyHash(null, "pepper")).toBeNull();
    expect(privacyHash("  ", "pepper")).toBeNull();
    const a = privacyHash("1.2.3.4", "pepper");
    const b = privacyHash("1.2.3.4", "pepper");
    expect(a).toBe(b);
    expect(a).not.toBe(privacyHash("1.2.3.4", "other"));
  });
});

describe("QUOTA_EXCEEDED error shape", () => {
  test("PreconditionError carries code details", () => {
    const e = new PreconditionError("Quota exceeded", {
      code: "QUOTA_EXCEEDED",
      resource: "challenges_per_org",
      limit: 1,
      current: 1,
    });
    expect(e.code).toBe("PRECONDITION");
    expect(e.details?.code).toBe("QUOTA_EXCEEDED");
  });
});
