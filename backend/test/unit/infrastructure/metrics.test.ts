import { describe, expect, test } from "bun:test";
import {
  InMemoryMetrics,
  sanitizeLabelValue,
} from "../../../src/infrastructure/observability/InMemoryMetrics";
import { METRICS } from "../../../src/infrastructure/observability/metricNames";

describe("InMemoryMetrics exposition", () => {
  test("emits exactly one TYPE line per metric family", () => {
    const metrics = new InMemoryMetrics();
    metrics.inc("requests_total", { route: "a" });
    metrics.inc("requests_total", { route: "b" });
    metrics.inc("requests_total", { route: "c" });

    const output = metrics.renderPrometheus();
    // A repeated TYPE for one family is invalid exposition and some scrapers reject the
    // entire payload — the previous implementation emitted one per series.
    const typeLines = output
      .split("\n")
      .filter((line) => line.startsWith("# TYPE requests_total"));
    expect(typeLines).toHaveLength(1);
    expect(typeLines[0]).toBe("# TYPE requests_total counter");
  });

  test("counters accumulate per label set", () => {
    const metrics = new InMemoryMetrics();
    metrics.inc("jobs_total", { queue: "email" });
    metrics.inc("jobs_total", { queue: "email" }, 4);
    metrics.inc("jobs_total", { queue: "events" });

    const output = metrics.renderPrometheus();
    expect(output).toContain('jobs_total{queue="email"} 5');
    expect(output).toContain('jobs_total{queue="events"} 1');
  });

  test("label order does not create separate series", () => {
    const metrics = new InMemoryMetrics();
    metrics.inc("x_total", { a: "1", b: "2" });
    metrics.inc("x_total", { b: "2", a: "1" });
    expect(metrics.renderPrometheus()).toContain('x_total{a="1",b="2"} 2');
  });

  test("gauges replace rather than accumulate", () => {
    const metrics = new InMemoryMetrics();
    metrics.setGauge("depth", 10, { queue: "email" });
    metrics.setGauge("depth", 3, { queue: "email" });
    expect(metrics.renderPrometheus()).toContain('depth{queue="email"} 3');
  });

  test("histograms emit cumulative buckets, a +Inf bucket, sum and count", () => {
    const metrics = new InMemoryMetrics();
    metrics.observe("latency_ms", 3);
    metrics.observe("latency_ms", 30);
    metrics.observe("latency_ms", 3_000);

    const output = metrics.renderPrometheus();
    expect(output).toContain("# TYPE latency_ms histogram");
    // Cumulative: the 5ms bucket holds only the 3ms observation.
    expect(output).toContain('latency_ms_bucket{le="5"} 1');
    // The 50ms bucket holds the 3ms and 30ms observations.
    expect(output).toContain('latency_ms_bucket{le="50"} 2');
    // +Inf must equal the total count, which is what makes the histogram well-formed.
    expect(output).toContain('latency_ms_bucket{le="+Inf"} 3');
    expect(output).toContain("latency_ms_sum 3033");
    expect(output).toContain("latency_ms_count 3");
  });

  test("histogram buckets are monotonically non-decreasing", () => {
    const metrics = new InMemoryMetrics();
    for (const value of [1, 7, 40, 900, 60_000]) {
      metrics.observe("spread_ms", value);
    }
    const buckets = metrics
      .renderPrometheus()
      .split("\n")
      .filter((l) => l.startsWith("spread_ms_bucket"))
      .map((l) => Number(l.split(" ").pop()));
    for (let i = 1; i < buckets.length; i += 1) {
      expect(buckets[i]!).toBeGreaterThanOrEqual(buckets[i - 1]!);
    }
  });

  test("a metric with a second-scale range gets its own buckets", () => {
    const metrics = new InMemoryMetrics();
    metrics.observe(METRICS.queueJobAgeSeconds, 45, { queue: "email" });
    const output = metrics.renderPrometheus();
    // Second-scale buckets, not the millisecond defaults.
    expect(output).toContain('le="60"');
    expect(output).toContain('le="21600"');
  });

  test("label values are escaped so exposition cannot be broken", () => {
    const metrics = new InMemoryMetrics();
    metrics.inc("weird_total", { note: 'has "quotes" and \\ backslash' });
    const output = metrics.renderPrometheus();
    expect(output).toContain('\\"quotes\\"');
    expect(output).toContain("\\\\");
  });

  test("renders empty rather than malformed when nothing was recorded", () => {
    expect(new InMemoryMetrics().renderPrometheus()).toBe("");
  });
});

describe("label cardinality protection (§22.1)", () => {
  test("a UUID never becomes a label value", () => {
    expect(sanitizeLabelValue("11111111-1111-4111-8111-111111111111")).toBe("__id__");
  });

  test("an email address never becomes a label value", () => {
    expect(sanitizeLabelValue("person@example.com")).toBe("__redacted__");
  });

  test("a long opaque value is collapsed to a sentinel", () => {
    // Which sentinel matters less than the invariant: it must not survive as a label.
    expect(sanitizeLabelValue("x".repeat(200))).toMatch(/^__[a-z]+__$/);
    expect(sanitizeLabelValue(`a long free-text ${"phrase ".repeat(20)}`)).toBe(
      "__long__",
    );
  });

  test("a bearer-style token never becomes a label value", () => {
    expect(sanitizeLabelValue("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9")).toBe(
      "__token__",
    );
  });

  test("a near-miss identifier is collapsed just like a canonical one", () => {
    // An earlier version recognised only a strict v4 UUID, so anything a character off
    // survived as its own time series.
    expect(sanitizeLabelValue("11111111-1111-4111-8111-111111111111")).toBe("__id__");
    expect(sanitizeLabelValue("111111110-1111-4111-8111-111111111111")).toBe("__id__");
    expect(sanitizeLabelValue("deadbeefdeadbeefdeadbeef")).toBe("__id__");
  });

  test("a bare numeric identifier is collapsed", () => {
    // Codes and ids frequently arrive as long digit strings.
    expect(sanitizeLabelValue("123456")).toBe("__numeric__");
  });

  test("ordinary bounded values pass through untouched", () => {
    for (const value of ["ok", "error", "email", "WEIGHTED_MEAN", "FORBIDDEN"]) {
      expect(sanitizeLabelValue(value)).toBe(value);
    }
  });

  test("a long but structured name is not mistaken for a token", () => {
    // Regression: `challenge-schedule-boundaries` is a real queue name at 29 characters and
    // was being collapsed, which merged every queue's metrics into a single series.
    for (const value of [
      "email",
      "domain-events",
      "challenge-schedule-boundaries",
      "public.organization.updated",
      "account.deletion.requested",
    ]) {
      expect(sanitizeLabelValue(value)).toBe(value);
    }
  });

  test("a user id in a label degrades the metric instead of exploding cardinality", () => {
    const metrics = new InMemoryMetrics();
    for (let i = 0; i < 50; i += 1) {
      metrics.inc("careless_total", {
        user: `1111111${i}-1111-4111-8111-111111111111`,
      });
    }
    const series = metrics
      .renderPrometheus()
      .split("\n")
      .filter((l) => l.startsWith("careless_total{"));
    // All 50 collapse into one series rather than creating a per-user time series.
    expect(series).toHaveLength(1);
    expect(series[0]).toContain("__id__");
  });

  test("unbounded distinct labels are capped rather than growing without limit", () => {
    const metrics = new InMemoryMetrics();
    for (let i = 0; i < 500; i += 1) {
      metrics.inc("unbounded_total", { key: `k${i}` });
    }
    const series = metrics
      .renderPrometheus()
      .split("\n")
      .filter((l) => l.startsWith("unbounded_total{"));
    // Capped, and the overflow is visible rather than silently dropped.
    expect(series.length).toBeLessThanOrEqual(201);
    expect(metrics.renderPrometheus()).toContain("__overflow__");
  });
});

describe("§22.2 required metric coverage", () => {
  /**
   * Each entry is a requirement from §22.2 paired with the registry name that satisfies it.
   * The assertion is deliberately about the registry rather than about emitted output: it
   * pins the list so a required metric cannot be quietly dropped in a refactor.
   */
  const REQUIRED: ReadonlyArray<[string, string]> = [
    ["request count per GraphQL operation", METRICS.graphqlOperationTotal],
    ["request latency per GraphQL operation", METRICS.graphqlOperationDurationMs],
    ["error rate per GraphQL operation", METRICS.graphqlOperationErrorsTotal],
    ["authentication failures", METRICS.authLoginTotal],
    ["rate-limit rejections", METRICS.rateLimitHitsTotal],
    ["transaction retries", METRICS.dbTransactionRetriesTotal],
    ["serialization failures", METRICS.dbSerializationFailuresTotal],
    ["RLS denials / access denied", METRICS.accessDeniedTotal],
    ["outbox pending count", METRICS.outboxEvents],
    ["outbox oldest age", METRICS.outboxOldestPendingAgeSeconds],
    ["outbox dead count", METRICS.outboxDeadLetterAlertsTotal],
    ["queue depth", METRICS.queueDepth],
    ["queue age", METRICS.queueJobAgeSeconds],
    ["job attempts", METRICS.queueJobAttemptsTotal],
    ["job failures", METRICS.queueJobFailuresTotal],
    ["worker processing time", METRICS.workerProcessingDurationMs],
    ["email delivery outcomes", METRICS.emailDeliveryTotal],
    ["media verification failures", METRICS.mediaVerificationFailuresTotal],
    ["subscription connection count", METRICS.subscriptionsActive],
    ["subscription disconnects", METRICS.subscriptionDisconnectsTotal],
    ["leaderboard recompute duration", METRICS.leaderboardRecomputeDurationMs],
    ["database connection-pool saturation", METRICS.dbConnectionPoolSaturation],
  ];

  test("every §22.2 requirement maps to a registered metric name", () => {
    for (const [requirement, name] of REQUIRED) {
      expect(typeof name === "string" && name.length > 0).toBe(true);
      // A stale registry entry would silently satisfy this, so also assert the name is
      // actually exported from the registry rather than an inline literal.
      expect(Object.values(METRICS) as ReadonlyArray<string>).toContain(name);
      void requirement;
    }
  });

  test("metric names are unique", () => {
    const names = Object.values(METRICS);
    expect(new Set(names).size).toBe(names.length);
  });

  test("metric names follow Prometheus naming rules", () => {
    for (const name of Object.values(METRICS)) {
      expect(name).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });
});
