import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(3000),
    HTTP_MAX_BODY_BYTES: z.coerce.number().int().positive().default(1_048_576),
    APP_URL: z.string().url(),
    APP_NAME: z.string().min(1).default("Innovation Platform"),
    /** Registrable site shared by the browser app and API, e.g. example.com. */
    AUTH_SITE_DOMAIN: z.string().trim().optional().default(""),

    DATABASE_URL: z.string().min(1),

    REDIS_CACHE_URL: z.string().min(1),
    REDIS_QUEUE_URL: z.string().min(1),
    /** Durable session store; defaults to queue Redis (noeviction) when unset */
    REDIS_SESSION_URL: z.string().min(1).optional(),
    /** GraphQL SSE / realtime pubsub; defaults to session Redis when unset (dev only) */
    REDIS_REALTIME_URL: z.string().min(1).optional(),
    /** Comma-separated allowed browser Origins for cookie-authenticated mutations */
    CSRF_TRUSTED_ORIGINS: z
      .string()
      .optional()
      .default("")
      .transform((s) =>
        s
          .split(",")
          .map((o) => o.trim())
          .filter((o) => o.length > 0),
      ),
    /** HMAC secret for six-digit verification/reset code digests (min 32 chars in prod) */
    CODE_DIGEST_SECRET: z.string().min(1).default("dev-only-code-digest-secret-change-me"),
    CODE_DIGEST_KEY_VERSION: z.coerce.number().int().positive().default(1),
    /** AES-GCM secret for short-lived email delivery secrets (min 32 chars in prod) */
    EMAIL_DELIVERY_ENCRYPTION_SECRET: z
      .string()
      .min(1)
      .default("dev-only-email-delivery-secret-change-me"),
    EMAIL_DELIVERY_KEY_VERSION: z.coerce.number().int().positive().default(1),
    /** Dev-only: allow queue and cache Redis URLs to resolve to the same host */
    ALLOW_SHARED_REDIS: z
      .string()
      .optional()
      .transform((v) => v === "true" || v === "1"),

    SESSION_COOKIE_NAME: z.string().min(1).default("imp_session"),
    SESSION_SLIDING_TTL_SECONDS: z.coerce.number().int().positive().default(86_400),
    SESSION_ABSOLUTE_TTL_SECONDS: z.coerce.number().int().positive().default(604_800),
    COOKIE_SECURE: z
      .string()
      .optional()
      .transform((v) => v === "true" || v === "1"),
    COOKIE_DOMAIN: z.string().optional().default(""),
    COOKIE_SAME_SITE: z.enum(["lax", "strict"]).default("lax"),

    ARGON2_MEMORY_COST: z.coerce.number().int().positive().default(65_536),
    ARGON2_TIME_COST: z.coerce.number().int().positive().default(3),
    ARGON2_PARALLELISM: z.coerce.number().int().positive().default(1),

    GOOGLE_CLIENT_ID: z.string().min(1),
    GOOGLE_CLIENT_SECRET: z.string().min(1),
    GOOGLE_REDIRECT_URI: z.string().url(),

    GITHUB_CLIENT_ID: z.string().min(1),
    GITHUB_CLIENT_SECRET: z.string().min(1),
    GITHUB_REDIRECT_URI: z.string().url(),

    RESEND_API_KEY: z.string().min(1),
    EMAIL_FROM: z.string().min(1),

    CLOUDINARY_CLOUD_NAME: z.string().min(1),
    CLOUDINARY_API_KEY: z.string().min(1),
    CLOUDINARY_API_SECRET: z.string().min(1),
    MAX_IMAGE_BYTES: z.coerce.number().int().positive().default(5_242_880),

    SUPERADMIN_EMAILS: z
      .string()
      .optional()
      .default("")
      .transform((s) =>
        s
          .split(",")
          .map((e) => e.trim().toLowerCase())
          .filter((e) => e.length > 0),
      ),

    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    OTEL_ENABLED: z
      .string()
      .optional()
      .transform((v) => v === "true" || v === "1"),
    OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional().default(""),
    OTEL_SERVICE_NAME: z.string().default("innovation-platform-api"),

    RATE_LIMIT_LOGIN_PER_MINUTE: z.coerce.number().int().positive().default(10),
    RATE_LIMIT_REGISTER_PER_MINUTE: z.coerce.number().int().positive().default(5),
    RATE_LIMIT_INVITE_REDEEM_PER_MINUTE: z.coerce.number().int().positive().default(20),
    RATE_LIMIT_TICKET_PER_MINUTE: z.coerce.number().int().positive().default(10),
    CODE_RATE_RESEND_SECONDS: z.coerce.number().int().positive().default(60),
    CODE_RATE_REQUEST_IDENTIFIER_15M: z.coerce.number().int().positive().default(3),
    CODE_RATE_REQUEST_IDENTIFIER_DAY: z.coerce.number().int().positive().default(10),
    CODE_RATE_REQUEST_IP_15M: z.coerce.number().int().positive().default(5),
    CODE_RATE_REQUEST_IP_DAY: z.coerce.number().int().positive().default(30),
    CODE_RATE_REQUEST_SESSION_15M: z.coerce.number().int().positive().default(5),
    CODE_RATE_REQUEST_GLOBAL_15M: z.coerce.number().int().positive().default(1000),
    CODE_RATE_ATTEMPT_CHALLENGE_15M: z.coerce.number().int().positive().default(5),
    CODE_RATE_ATTEMPT_IDENTIFIER_15M: z.coerce.number().int().positive().default(15),
    CODE_RATE_ATTEMPT_IDENTIFIER_DAY: z.coerce.number().int().positive().default(100),
    CODE_RATE_ATTEMPT_IP_15M: z.coerce.number().int().positive().default(25),
    CODE_RATE_ATTEMPT_IP_DAY: z.coerce.number().int().positive().default(100),
    CODE_RATE_ATTEMPT_SESSION_15M: z.coerce.number().int().positive().default(15),
    CODE_RATE_ATTEMPT_GLOBAL_15M: z.coerce.number().int().positive().default(5000),

    /** Durable org quotas (0 = unlimited). Race-safe via advisory locks. */
    QUOTA_CHALLENGES_PER_ORG: z.coerce.number().int().min(0).default(50),
    QUOTA_TEAMS_PER_CHALLENGE: z.coerce.number().int().min(0).default(500),
    QUOTA_ACTIVE_MEDIA_INTENTS_PER_USER: z.coerce.number().int().min(0).default(20),
    QUOTA_ANNOUNCEMENTS_PER_ORG_DAY: z.coerce.number().int().min(0).default(100),

    /**
     * Cloudflare Turnstile secret. When empty, captcha is not enforced (dev).
     * Set CAPTCHA_REQUIRED=true in production with a real secret.
     */
    CAPTCHA_PROVIDER: z.enum(["none", "turnstile"]).default("none"),
    CAPTCHA_SECRET: z.string().optional().default(""),
    CAPTCHA_REQUIRED: z
      .string()
      .optional()
      .transform((v) => v === "true" || v === "1"),

    /** Scheduler reconciliation interval (ms) */
    SCHEDULER_INTERVAL_MS: z.coerce.number().int().positive().default(60_000),

    GRAPHQL_MAX_DEPTH: z.coerce.number().int().positive().default(10),
    GRAPHQL_MAX_DEPTH_ANONYMOUS: z.coerce.number().int().positive().default(6),
    GRAPHQL_MAX_COST: z.coerce.number().int().positive().default(1000),
    GRAPHQL_MAX_COST_ANONYMOUS: z.coerce.number().int().positive().default(300),
    /**
     * When true, anonymous GraphQL requests must match ANONYMOUS_PERSISTED_QUERY_HASHES.
     * Defaults off in development so local exploration works; prefer true in production
     * once the frontend allow-list is populated.
     */
    PERSISTED_QUERIES_ENFORCED: z
      .string()
      .optional()
      .transform((v) => v === "true" || v === "1"),
    /** Redis TTL for async export job status keys (seconds) */
    EXPORT_STATUS_TTL_SECONDS: z.coerce.number().int().positive().default(86_400),

    /**
     * Schema introspection policy (§11). `auto` enables it outside production.
     * Production defaults to closed; set `on` deliberately if tooling requires it.
     */
    GRAPHQL_INTROSPECTION: z.enum(["auto", "on", "off"]).default("auto"),

    /**
     * How recently a session must have authenticated to perform a sensitive identity
     * change (§9.2, §10.8) when no password credential exists to re-prove with.
     */
    RECENT_AUTH_WINDOW_SECONDS: z.coerce.number().int().positive().default(900),

    /** Compromised-password rejection (§9.3). `off` is refused in production. */
    PASSWORD_BREACH_CHECK: z.enum(["hibp", "blocklist", "off"]).default("hibp"),
    PASSWORD_BREACH_TIMEOUT_MS: z.coerce.number().int().positive().default(1_500),
    /** Sightings in the breach corpus before a password is rejected. */
    PASSWORD_BREACH_MIN_OCCURRENCES: z.coerce.number().int().positive().default(1),
    /**
     * How long a k-anonymity range bucket stays cached. The breach corpus changes on the
     * order of months, so a long TTL keeps signup off the network without weakening the
     * check. 0 disables bucket caching.
     */
    PASSWORD_BREACH_CACHE_TTL_SECONDS: z.coerce.number().int().min(0).default(86_400),

    /**
     * `resend` sends for real; `capture` records deliveries in Redis so the outbox →
     * queue → worker pipeline is verifiable without an external dependency. `capture`
     * is refused in production.
     */
    EMAIL_TRANSPORT: z.enum(["resend", "capture"]).default("resend"),
    EMAIL_CAPTURE_TTL_SECONDS: z.coerce.number().int().positive().default(3_600),
    /** Svix signing secret for POST /webhooks/resend. Required in production. */
    RESEND_WEBHOOK_SECRET: z.string().optional().default(""),

    /** Public read cache-aside TTLs (§19). 0 disables caching for that surface. */
    CACHE_PUBLIC_TTL_SECONDS: z.coerce.number().int().min(0).default(60),
    CACHE_PUBLIC_NEGATIVE_TTL_SECONDS: z.coerce.number().int().min(0).default(15),
    /** Single-flight lease held while one caller populates a cold key. */
    CACHE_SINGLEFLIGHT_LEASE_MS: z.coerce.number().int().positive().default(3_000),
    CACHE_SINGLEFLIGHT_WAIT_MS: z.coerce.number().int().positive().default(2_000),

    /** Retention & deletion policy (§20.3). 0 disables that sweep. */
    RETENTION_ACCOUNT_DELETION_GRACE_DAYS: z.coerce.number().int().min(0).default(14),
    RETENTION_SECURITY_EVENT_DAYS: z.coerce.number().int().min(0).default(400),
    RETENTION_CONSUMED_CHALLENGE_DAYS: z.coerce.number().int().min(0).default(30),
    RETENTION_EXPORT_ARTIFACT_DAYS: z.coerce.number().int().min(0).default(30),
    RETENTION_PUBLISHED_OUTBOX_DAYS: z.coerce.number().int().min(0).default(30),
    /**
     * Disabled by default: audit history is frequently subject to statutory minimum
     * retention, so purging it must be a deliberate, signed-off deployment decision.
     */
    RETENTION_AUDIT_DAYS: z.coerce.number().int().min(0).default(0),
    /** Disabled by default: ticket bodies are user-authored content, not a security default. */
    RETENTION_SUPPORT_TICKET_DAYS: z.coerce.number().int().min(0).default(0),
    /** Deliverability history ages out like other operational records. */
    RETENTION_EMAIL_DELIVERY_EVENT_DAYS: z.coerce.number().int().min(0).default(90),
    RETENTION_SWEEP_BATCH_SIZE: z.coerce.number().int().positive().default(500),

    /** Ops endpoints (/health/*, /metrics) for the non-API processes (§22.3). */
    OUTBOX_WORKER_OPS_PORT: z.coerce.number().int().min(0).default(3101),
    QUEUE_WORKER_OPS_PORT: z.coerce.number().int().min(0).default(3102),
    SCHEDULER_OPS_PORT: z.coerce.number().int().min(0).default(3103),
  })
  .superRefine((cfg, ctx) => {
    const sessionUrl = cfg.REDIS_SESSION_URL ?? cfg.REDIS_QUEUE_URL;
    const realtimeUrl =
      cfg.REDIS_REALTIME_URL ?? cfg.REDIS_SESSION_URL ?? cfg.REDIS_QUEUE_URL;

    if (cfg.NODE_ENV === "production" && !cfg.COOKIE_SECURE) {
      ctx.addIssue({
        code: "custom",
        path: ["COOKIE_SECURE"],
        message: "COOKIE_SECURE must be true in production",
      });
    }
    if (cfg.NODE_ENV === "production") {
      const appUrl = new URL(cfg.APP_URL);
      if (appUrl.protocol !== "https:") {
        ctx.addIssue({
          code: "custom",
          path: ["APP_URL"],
          message: "APP_URL must use HTTPS in production",
        });
      }
      const siteDomain = normalizeDomain(cfg.AUTH_SITE_DOMAIN);
      if (!siteDomain) {
        ctx.addIssue({
          code: "custom",
          path: ["AUTH_SITE_DOMAIN"],
          message:
            "AUTH_SITE_DOMAIN is required in production to verify same-site cookie and SSE origins",
        });
      } else {
        const origins = [cfg.APP_URL, ...cfg.CSRF_TRUSTED_ORIGINS];
        for (const origin of origins) {
          let parsed: URL;
          try {
            parsed = new URL(origin);
          } catch {
            ctx.addIssue({
              code: "custom",
              path: ["CSRF_TRUSTED_ORIGINS"],
              message: `Invalid production browser origin: ${origin}`,
            });
            continue;
          }
          if (parsed.protocol !== "https:") {
            ctx.addIssue({
              code: "custom",
              path: ["CSRF_TRUSTED_ORIGINS"],
              message: `Production browser origin must use HTTPS: ${parsed.origin}`,
            });
          }
          if (!isHostWithinSite(parsed.hostname, siteDomain)) {
            ctx.addIssue({
              code: "custom",
              path: ["AUTH_SITE_DOMAIN"],
              message: `${parsed.hostname} is outside AUTH_SITE_DOMAIN ${siteDomain}`,
            });
          }
        }
        const cookieDomain = normalizeDomain(cfg.COOKIE_DOMAIN);
        if (cookieDomain && cookieDomain !== siteDomain) {
          ctx.addIssue({
            code: "custom",
            path: ["COOKIE_DOMAIN"],
            message: "COOKIE_DOMAIN must match AUTH_SITE_DOMAIN when configured",
          });
        }
      }
      if (!cfg.COOKIE_DOMAIN && !cfg.SESSION_COOKIE_NAME.startsWith("__Host-")) {
        ctx.addIssue({
          code: "custom",
          path: ["SESSION_COOKIE_NAME"],
          message:
            "Host-only production cookies must use the __Host- prefix",
        });
      }
      if (cfg.COOKIE_DOMAIN && cfg.SESSION_COOKIE_NAME.startsWith("__Host-")) {
        ctx.addIssue({
          code: "custom",
          path: ["COOKIE_DOMAIN"],
          message: "__Host- cookies cannot set COOKIE_DOMAIN",
        });
      }
    }
    if (cfg.NODE_ENV === "production" && sessionUrl === cfg.REDIS_CACHE_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["REDIS_SESSION_URL"],
        message:
          "REDIS_SESSION_URL must not share the evictable cache Redis in production",
      });
    }
    if (
      cfg.NODE_ENV === "production" &&
      !cfg.ALLOW_SHARED_REDIS &&
      cfg.REDIS_QUEUE_URL === cfg.REDIS_CACHE_URL
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["REDIS_QUEUE_URL"],
        message:
          "REDIS_QUEUE_URL must not equal REDIS_CACHE_URL in production (set ALLOW_SHARED_REDIS only for emergency override)",
      });
    }
    if (
      cfg.NODE_ENV === "production" &&
      !cfg.ALLOW_SHARED_REDIS &&
      (realtimeUrl === cfg.REDIS_QUEUE_URL ||
        realtimeUrl === cfg.REDIS_CACHE_URL)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["REDIS_REALTIME_URL"],
        message:
          "REDIS_REALTIME_URL must not share queue or cache Redis in production",
      });
    }
    if (
      cfg.NODE_ENV === "production" &&
      cfg.CODE_DIGEST_SECRET.length < 32
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["CODE_DIGEST_SECRET"],
        message: "CODE_DIGEST_SECRET must be at least 32 characters in production",
      });
    }
    if (
      cfg.NODE_ENV === "production" &&
      cfg.EMAIL_DELIVERY_ENCRYPTION_SECRET.length < 32
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["EMAIL_DELIVERY_ENCRYPTION_SECRET"],
        message:
          "EMAIL_DELIVERY_ENCRYPTION_SECRET must be at least 32 characters in production",
      });
    }
    if (
      cfg.NODE_ENV === "production" &&
      cfg.CSRF_TRUSTED_ORIGINS.length === 0
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["CSRF_TRUSTED_ORIGINS"],
        message: "CSRF_TRUSTED_ORIGINS required in production for cookie GraphQL",
      });
    }
    if (
      cfg.NODE_ENV === "production" &&
      (cfg.CAPTCHA_REQUIRED || cfg.CAPTCHA_PROVIDER === "turnstile") &&
      (!cfg.CAPTCHA_SECRET || cfg.CAPTCHA_SECRET.length < 10)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["CAPTCHA_SECRET"],
        message: "CAPTCHA_SECRET required when CAPTCHA is enabled in production",
      });
    }
    if (cfg.NODE_ENV === "production" && cfg.PASSWORD_BREACH_CHECK === "off") {
      ctx.addIssue({
        code: "custom",
        path: ["PASSWORD_BREACH_CHECK"],
        message:
          "PASSWORD_BREACH_CHECK must be 'hibp' or 'blocklist' in production (§9.3)",
      });
    }
    if (cfg.NODE_ENV === "production" && cfg.EMAIL_TRANSPORT !== "resend") {
      ctx.addIssue({
        code: "custom",
        path: ["EMAIL_TRANSPORT"],
        message: "EMAIL_TRANSPORT must be 'resend' in production",
      });
    }
    if (
      cfg.NODE_ENV === "production" &&
      cfg.RESEND_WEBHOOK_SECRET.trim().length < 16
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["RESEND_WEBHOOK_SECRET"],
        message:
          "RESEND_WEBHOOK_SECRET is required in production to verify delivery webhooks",
      });
    }
    if (cfg.NODE_ENV === "production" && cfg.GRAPHQL_INTROSPECTION === "on") {
      // Not an error — some deployments genuinely need it — but it must be deliberate,
      // so require the persisted-operation allow-list to be enforced alongside it.
      if (!cfg.PERSISTED_QUERIES_ENFORCED) {
        ctx.addIssue({
          code: "custom",
          path: ["GRAPHQL_INTROSPECTION"],
          message:
            "Production introspection requires PERSISTED_QUERIES_ENFORCED=true",
        });
      }
    }
    // Silence unused in refine — realtime default applied in transform
    void realtimeUrl;
  })
  .transform((cfg) => {
    const session = cfg.REDIS_SESSION_URL ?? cfg.REDIS_QUEUE_URL;
    const realtime = cfg.REDIS_REALTIME_URL ?? session;
    return {
      ...cfg,
      REDIS_SESSION_URL: session,
      REDIS_REALTIME_URL: realtime,
    };
  });

export type AppConfig = z.infer<typeof envSchema>;

let cached: AppConfig | null = null;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  if (cached) {
    return cached;
  }
  const parsed = envSchema.safeParse(normalizeEnvAliases(env));
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid configuration:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}

export function resetConfigCache(): void {
  cached = null;
}

function normalizeEnvAliases(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return {
    ...env,
    REDIS_CACHE_URL: env.REDIS_CACHE_URL ?? env.CACHE_REDIS_URL,
    REDIS_QUEUE_URL: env.REDIS_QUEUE_URL ?? env.QUEUE_REDIS_URL,
    REDIS_REALTIME_URL: env.REDIS_REALTIME_URL ?? env.REALTIME_REDIS_URL,
  };
}

function normalizeDomain(value: string): string {
  return value.trim().toLowerCase().replace(/^\./, "").replace(/\.$/, "");
}

function isHostWithinSite(hostname: string, siteDomain: string): boolean {
  const host = normalizeDomain(hostname);
  return host === siteDomain || host.endsWith(`.${siteDomain}`);
}
