import { afterEach, describe, expect, test } from "bun:test";
import { startOpsServer, type OpsServer } from "../../src/infrastructure/observability/opsServer";
import { InMemoryMetrics } from "../../src/infrastructure/observability/InMemoryMetrics";
import type { Logger } from "../../src/shared/logging/logger";

const silentLogger = {
  info: () => {},
  warn: () => {},
  error: () => {},
  debug: () => {},
} as unknown as Logger;

/**
 * Gate 5/8 — worker health and metrics endpoints (§22.3).
 *
 * Exercises the readiness state machine directly rather than by racing a real SIGTERM: the
 * drain window is milliseconds wide when nothing is in flight, so a timing-based test would
 * be a flake that proves nothing.
 */
describe("ops server", () => {
  let server: OpsServer | null = null;

  /**
   * A fresh, never-reused port per server.
   *
   * Three constraints collide here. A fixed incrementing base collided across files when the
   * whole suite ran in one process. Pure randomness still collides occasionally — two servers
   * drawing the same number in one run means a test fetches the *other* one and reads a
   * plausible-but-wrong response, which is exactly the kind of flake that gets re-run rather
   * than fixed. And `startOpsServer` treats port 0 as "disabled", so an ephemeral bind is not
   * available.
   *
   * A random base plus a monotonic offset gives both properties: different files pick
   * different bases, and within a file no port is ever handed out twice.
   */
  const portBase = 40_000 + Math.floor(Math.random() * 20_000);
  let portOffset = 0;
  const nextPort = (): number => portBase + (portOffset++ % 1_000);

  afterEach(async () => {
    await server?.stop().catch(() => undefined);
    server = null;
  });

  function start(options: {
    ready: boolean;
    draining: boolean;
    details?: Record<string, boolean>;
  }): { url: string; metrics: InMemoryMetrics } {
    const metrics = new InMemoryMetrics();
    const port = nextPort();
    server = startOpsServer({
      service: "test-worker",
      port,
      logger: silentLogger,
      metrics,
      isDraining: () => options.draining,
      checkReadiness: async () => ({
        ready: options.ready,
        details: options.details ?? { database: options.ready },
      }),
    });
    return { url: `http://127.0.0.1:${port}`, metrics };
  }

  test("liveness reports ok without consulting dependencies", async () => {
    // Deliberately unready: liveness must still answer, or a transient database blip would
    // trigger a restart loop.
    const { url } = start({ ready: false, draining: false });
    const response = await fetch(`${url}/health/live`);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { status: string; service: string };
    expect(body.status).toBe("ok");
    expect(body.service).toBe("test-worker");
  });

  test("readiness reports ready with its dependency detail", async () => {
    const { url } = start({
      ready: true,
      draining: false,
      details: { database: true, queueRedis: true },
    });
    const response = await fetch(`${url}/health/ready`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ready",
      service: "test-worker",
      database: true,
      queueRedis: true,
    });
  });

  test("readiness fails with 503 when a dependency is down", async () => {
    const { url } = start({
      ready: false,
      draining: false,
      details: { database: true, queueRedis: false },
    });
    const response = await fetch(`${url}/health/ready`);
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      status: "not_ready",
      queueRedis: false,
    });
  });

  test("readiness reports draining before dependencies are even checked", async () => {
    // Shutdown flips this first so orchestration stops routing while in-flight work drains.
    // A draining replica is not ready even though every dependency is healthy.
    const { url } = start({ ready: true, draining: true });
    const response = await fetch(`${url}/health/ready`);
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ status: "draining" });
  });

  test("metrics serve valid Prometheus exposition", async () => {
    const { url, metrics } = start({ ready: true, draining: false });
    metrics.inc("sweep_total", { result: "ok" });
    metrics.observe("sweep_duration_ms", 42);

    const response = await fetch(`${url}/metrics`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/plain");

    const body = await response.text();
    expect(body).toContain("# TYPE sweep_total counter");
    expect(body).toContain('sweep_total{result="ok"} 1');
    expect(body).toContain("# TYPE sweep_duration_ms histogram");
    expect(body).toContain('sweep_duration_ms_bucket{le="+Inf"} 1');

    // One TYPE line per family, or strict scrapers reject the payload.
    const typeLines = body.split("\n").filter((l) => l.startsWith("# TYPE"));
    expect(new Set(typeLines).size).toBe(typeLines.length);
  });

  test("the process uptime gauge is published on start", async () => {
    const { url } = start({ ready: true, draining: false });
    const body = await (await fetch(`${url}/metrics`)).text();
    expect(body).toContain('process_up_since_seconds{service="test-worker"}');
  });

  test("an unknown path is a 404, not an error", async () => {
    const { url } = start({ ready: true, draining: false });
    const response = await fetch(`${url}/anything-else`);
    expect(response.status).toBe(404);
  });

  test("port 0 disables the server entirely", () => {
    // Keeps tests and one-shot local runs from binding ports.
    const disabled = startOpsServer({
      service: "disabled",
      port: 0,
      logger: silentLogger,
      metrics: new InMemoryMetrics(),
      isDraining: () => false,
      checkReadiness: async () => ({ ready: true, details: {} }),
    });
    expect(disabled).toBeNull();
  });

  test("a readiness probe that throws is reported as not ready", async () => {
    const metrics = new InMemoryMetrics();
    const port = nextPort();
    server = startOpsServer({
      service: "throwing",
      port,
      logger: silentLogger,
      metrics,
      isDraining: () => false,
      checkReadiness: async () => {
        throw new Error("connection refused");
      },
    });
    const response = await fetch(`http://127.0.0.1:${port}/health/ready`);
    expect(response.status).toBe(503);
    const body = await response.text();
    // The failure reason must not reach the response body.
    expect(body).not.toContain("connection refused");
  });
});
