/**
 * Read-only probe of every external dependency (§22.3 operational preconditions).
 *
 * Answers "is this deployment actually able to do its job", which `/health/ready` cannot:
 * readiness only checks that a *configured* value is non-empty, so a revoked API key or a
 * wrong Cloudinary secret passes readiness and fails at the first real send.
 *
 * Strictly read-only. Nothing is created, sent, or uploaded — the Resend probe lists API
 * keys rather than sending mail, and Cloudinary's `/ping` creates no asset.
 *
 * Usage: bun run scripts/verify-credentials.ts [--json]
 * Exit code 1 if any required dependency fails.
 */
import "dotenv/config";
import { Client } from "pg";
import Redis from "ioredis";
import { loadConfig } from "../src/shared/config/env";

type Status = "ok" | "failed" | "skipped";

interface ProbeResult {
  readonly name: string;
  readonly status: Status;
  readonly detail: string;
  /** A failure here means the deployment cannot function. */
  readonly required: boolean;
}

const results: ProbeResult[] = [];

function record(
  name: string,
  status: Status,
  detail: string,
  required = true,
): void {
  results.push({ name, status, detail, required });
}

async function probePostgres(label: string, url: string | undefined): Promise<void> {
  if (!url) {
    record(label, "skipped", "not configured", false);
    return;
  }
  const client = new Client({
    connectionString: url,
    connectionTimeoutMillis: 4_000,
  });
  try {
    await client.connect();
    const version = await client.query<{ v: string }>(
      "SELECT current_setting('server_version') AS v",
    );
    const role = await client.query<{
      role: string;
      rolsuper: boolean;
      rolbypassrls: boolean;
    }>(
      `SELECT current_user AS role, r.rolsuper, r.rolbypassrls
         FROM pg_roles r WHERE r.rolname = current_user`,
    );
    const row = role.rows[0];
    const flags: string[] = [];
    // §5.3: the runtime role must not be able to sidestep tenant isolation.
    if (row?.rolsuper) flags.push("SUPERUSER");
    if (row?.rolbypassrls) flags.push("BYPASSRLS");
    if (label === "postgres (runtime role)" && flags.length > 0) {
      record(
        label,
        "failed",
        `role ${row?.role} holds ${flags.join("+")} — it must not`,
      );
      return;
    }
    record(
      label,
      "ok",
      `PostgreSQL ${version.rows[0]?.v} as ${row?.role}${flags.length ? ` (${flags.join("+")})` : ""}`,
    );
  } catch (error) {
    record(label, "failed", message(error));
  } finally {
    await client.end().catch(() => undefined);
  }
}

async function probeRedis(label: string, url: string): Promise<void> {
  const redis = new Redis(url, {
    connectTimeout: 4_000,
    maxRetriesPerRequest: 1,
    lazyConnect: true,
    retryStrategy: () => null,
    enableOfflineQueue: false,
  });
  redis.on("error", () => {
    /* surfaced by the awaited call below */
  });
  try {
    await redis.connect();
    const pong = await redis.ping();
    // Queue Redis must not evict: BullMQ state loss silently drops jobs (§8).
    const policy = await redis
      .config("GET", "maxmemory-policy")
      .catch(() => ["maxmemory-policy", "unknown"] as string[]);
    const evictionPolicy = Array.isArray(policy) ? policy[1] : "unknown";
    const isQueue = label.includes("queue");
    if (isQueue && evictionPolicy !== "noeviction" && evictionPolicy !== "unknown") {
      record(
        label,
        "failed",
        `maxmemory-policy is ${evictionPolicy}; queue Redis requires noeviction`,
      );
      return;
    }
    record(label, "ok", `${pong}, maxmemory-policy=${evictionPolicy}`);
  } catch (error) {
    record(label, "failed", message(error));
  } finally {
    redis.disconnect();
  }
}

async function probeResend(apiKey: string): Promise<void> {
  if (!isConfigured(apiKey)) {
    record("resend", "skipped", "RESEND_API_KEY not configured", false);
    return;
  }
  try {
    // Listing keys is the cheapest authenticated read; it sends nothing.
    const response = await fetch("https://api.resend.com/api-keys", {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(8_000),
    });
    if (response.ok) {
      record("resend", "ok", `authenticated (HTTP ${response.status})`);
      return;
    }
    const body = await response.text().catch(() => "");
    record(
      "resend",
      "failed",
      `HTTP ${response.status} ${truncate(body, 160)} — replace the API key; no retry will help`,
    );
  } catch (error) {
    record("resend", "failed", message(error));
  }
}

async function probeCloudinary(
  cloudName: string,
  apiKey: string,
  apiSecret: string,
): Promise<void> {
  if (!isConfigured(cloudName) || !isConfigured(apiKey) || !isConfigured(apiSecret)) {
    record("cloudinary", "skipped", "not configured", false);
    return;
  }
  try {
    // `/ping` is Cloudinary's own credential check and creates no asset.
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/ping`,
      {
        headers: {
          Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`,
        },
        signal: AbortSignal.timeout(8_000),
      },
    );
    record(
      "cloudinary",
      response.ok ? "ok" : "failed",
      `HTTP ${response.status}`,
    );
  } catch (error) {
    record("cloudinary", "failed", message(error));
  }
}

function probeOAuth(
  provider: string,
  clientId: string,
  clientSecret: string,
  redirectUri: string,
): void {
  // Client credentials cannot be validated without a user-driven authorization round trip,
  // so this checks shape and configuration completeness only.
  if (!isConfigured(clientId) || !isConfigured(clientSecret)) {
    record(`oauth:${provider}`, "skipped", "not configured", false);
    return;
  }
  try {
    const url = new URL(redirectUri);
    record(
      `oauth:${provider}`,
      "ok",
      `client configured, callback ${url.origin}${url.pathname}`,
    );
  } catch {
    record(`oauth:${provider}`, "failed", `invalid redirect URI: ${redirectUri}`);
  }
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

/** Treats obvious placeholders as unconfigured, matching the readiness probe's convention. */
function isConfigured(value: string | undefined): boolean {
  if (!value) return false;
  const lower = value.trim().toLowerCase();
  return (
    lower.length > 0 &&
    !lower.includes("placeholder") &&
    !lower.includes("changeme") &&
    !lower.startsWith("your-")
  );
}

async function main(): Promise<void> {
  const config = loadConfig();

  await probePostgres("postgres (runtime role)", config.DATABASE_URL);
  await probePostgres("postgres (migration owner)", process.env.DATABASE_URL_MIGRATE);
  await probeRedis("redis:cache", config.REDIS_CACHE_URL);
  await probeRedis("redis:queue", config.REDIS_QUEUE_URL);
  await probeRedis("redis:session", config.REDIS_SESSION_URL);
  await probeRedis("redis:realtime", config.REDIS_REALTIME_URL);

  if (config.EMAIL_TRANSPORT === "capture") {
    record(
      "resend",
      "skipped",
      "EMAIL_TRANSPORT=capture — mail is recorded, not sent",
      false,
    );
  } else {
    await probeResend(config.RESEND_API_KEY);
  }

  record(
    "resend:webhook",
    isConfigured(config.RESEND_WEBHOOK_SECRET) ? "ok" : "skipped",
    isConfigured(config.RESEND_WEBHOOK_SECRET)
      ? "signing secret configured"
      : "RESEND_WEBHOOK_SECRET not set; delivery events will be refused",
    config.NODE_ENV === "production",
  );

  await probeCloudinary(
    config.CLOUDINARY_CLOUD_NAME,
    config.CLOUDINARY_API_KEY,
    config.CLOUDINARY_API_SECRET,
  );

  probeOAuth(
    "google",
    config.GOOGLE_CLIENT_ID,
    config.GOOGLE_CLIENT_SECRET,
    config.GOOGLE_REDIRECT_URI,
  );
  probeOAuth(
    "github",
    config.GITHUB_CLIENT_ID,
    config.GITHUB_CLIENT_SECRET,
    config.GITHUB_REDIRECT_URI,
  );

  record(
    "captcha",
    config.CAPTCHA_PROVIDER === "none" ? "skipped" : "ok",
    config.CAPTCHA_PROVIDER === "none"
      ? "CAPTCHA_PROVIDER=none"
      : `${config.CAPTCHA_PROVIDER} configured`,
    config.NODE_ENV === "production" && config.CAPTCHA_REQUIRED === true,
  );

  record(
    "password breach check",
    config.PASSWORD_BREACH_CHECK === "off" ? "skipped" : "ok",
    `PASSWORD_BREACH_CHECK=${config.PASSWORD_BREACH_CHECK}`,
    config.NODE_ENV === "production",
  );

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ results }, null, 2));
  } else {
    const width = Math.max(...results.map((r) => r.name.length));
    for (const result of results) {
      const mark =
        result.status === "ok" ? "✓" : result.status === "skipped" ? "–" : "✗";
      console.log(`${mark} ${result.name.padEnd(width)}  ${result.detail}`);
    }
  }

  const blocking = results.filter((r) => r.required && r.status === "failed");
  if (blocking.length > 0) {
    console.error(
      `\n${blocking.length} required dependency check(s) failed: ${blocking
        .map((r) => r.name)
        .join(", ")}`,
    );
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
