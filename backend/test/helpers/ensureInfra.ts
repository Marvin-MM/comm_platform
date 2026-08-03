import { loadConfig, resetConfigCache } from "../../src/shared/config/env";
import Redis from "ioredis";
import pg from "pg";

/**
 * Ensures Postgres + Redis are reachable before integration/concurrency suites.
 * Infrastructure startup is explicit (`bun run infra:up`) so Bun's short
 * default hook timeout is not spent trying to start Docker from inside tests.
 */
export async function ensureTestInfra(options?: {
  timeoutMs?: number;
}): Promise<void> {
  const timeoutMs = options?.timeoutMs ?? 3_000;

  resetConfigCache();
  // Load env early so we fail fast on missing config
  const config = loadConfig();

  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;

  while (Date.now() < deadline) {
    try {
      await pingPostgres(normalizeLocalhost(config.DATABASE_URL));
      await pingRedis(normalizeLocalhost(config.REDIS_CACHE_URL));
      await pingRedis(normalizeLocalhost(config.REDIS_QUEUE_URL));
      await pingRedis(normalizeLocalhost(config.REDIS_SESSION_URL));
      await pingRedis(normalizeLocalhost(config.REDIS_REALTIME_URL));
      return;
    } catch (err) {
      lastError = err;
      await Bun.sleep(250);
    }
  }

  const hint =
    "Integration/concurrency tests need Postgres + Redis.\n" +
    "  cd backend && bun run infra:up\n" +
    `Last error: ${lastError instanceof Error ? lastError.message : String(lastError)}`;
  throw new Error(hint);
}

async function pingPostgres(databaseUrl: string): Promise<void> {
  const client = new pg.Client({
    connectionString: databaseUrl,
    connectionTimeoutMillis: 250,
    query_timeout: 250,
    statement_timeout: 250,
  });
  try {
    await client.connect();
    await client.query("SELECT 1");
  } finally {
    await client.end().catch(() => undefined);
  }
}

async function pingRedis(url: string): Promise<void> {
  const redis = new Redis(url, {
    maxRetriesPerRequest: 1,
    connectTimeout: 250,
    enableOfflineQueue: false,
    family: 4,
    lazyConnect: true,
    retryStrategy: () => null,
  });
  redis.on("error", () => {
    /* suppress unhandled during probe */
  });
  try {
    await redis.connect();
    const pong = await redis.ping();
    if (pong !== "PONG") {
      throw new Error(`Redis ping failed for ${url}`);
    }
  } finally {
    redis.disconnect();
  }
}

function normalizeLocalhost(urlRaw: string): string {
  try {
    const url = new URL(urlRaw);
    if (url.hostname === "localhost") {
      url.hostname = "127.0.0.1";
    }
    return url.toString();
  } catch {
    return urlRaw;
  }
}
