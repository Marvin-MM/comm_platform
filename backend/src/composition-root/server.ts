import "dotenv/config";
import { Elysia } from "elysia";
import { createYoga } from "graphql-yoga";
import depthLimit from "graphql-depth-limit";
import { GraphQLError, type ValidationRule } from "graphql";
import { ZodError } from "zod";
import { createContainer } from "./container";
import { createSchema } from "../interfaces/graphql/schema";
import { buildGraphQLContext } from "../interfaces/graphql/context/buildContext";
import type { GraphQLContext } from "../interfaces/graphql/context/GraphQLContext";
import { buildSessionCookie, clearSessionCookie } from "../interfaces/http/cookies";
import { initTracing } from "../shared/observability/tracing";
import { mapUnknownError } from "../interfaces/graphql/errors/mapDomainError";
import { createQueryCostRule } from "../interfaces/graphql/protection/queryCost";
import {
  assertAnonymousPersistedQuery,
  hashQueryDocument,
} from "../interfaces/graphql/protection/persistedQueries";
import { isExpectedGraphQLError } from "../interfaces/graphql/errors/isExpectedGraphQLError";
import { privacyHash } from "../shared/crypto/privacyHash";
import { createOperationMetricsPlugin } from "../interfaces/graphql/protection/operationMetrics";
import { sampleConnectionPool } from "../infrastructure/observability/opsServer";
import { handleResendWebhook } from "../interfaces/http/webhooks/resendWebhook";
import {
  createIntrospectionRule,
  introspectionEnabled,
} from "../interfaces/graphql/protection/introspection";

async function main() {
  const container = createContainer();
  await assertDatabaseSchemaCompatible(container);
  await initTracing(container.config, container.logger);
  const graphqlTrustedOrigins = [
    ...new Set([
      container.config.APP_URL,
      ...container.config.CSRF_TRUSTED_ORIGINS,
    ]),
  ];

  const schema = createSchema();
  // Only when explicitly enabled — require a populated allow-list before turning on in prod
  const enforcedPersisted = container.config.PERSISTED_QUERIES_ENFORCED === true;
  const allowIntrospection = introspectionEnabled(
    container.config.GRAPHQL_INTROSPECTION,
    container.config.NODE_ENV,
  );

  const yoga = createYoga({
    schema,
    graphqlEndpoint: "/graphql",
    // GraphiQL is an introspection client, so it follows the same policy.
    landingPage: allowIntrospection,
    context: async ({ request }) => buildGraphQLContext(request, container),
    // Avoid Yoga/Bun dumping expected client errors (UNAUTHORIZED, etc.) as ERR stacks
    logging: {
      debug: (...args: unknown[]) => container.logger.debug({ args }, "yoga"),
      info: (...args: unknown[]) => container.logger.info({ args }, "yoga"),
      warn: (...args: unknown[]) => container.logger.warn({ args }, "yoga"),
      error: (...args: unknown[]) => {
        const first = args[0];
        if (isExpectedGraphQLError(first)) {
          container.logger.debug(
            { err: first instanceof Error ? first.message : first },
            "GraphQL expected client error",
          );
          return;
        }
        // Yoga often logs Error objects for domain GraphQLError
        if (
          first instanceof Error &&
          (first.name === "GraphQLError" || isExpectedGraphQLError(first))
        ) {
          const code = (first as Error & { extensions?: { code?: string } }).extensions
            ?.code;
          if (code && code !== "INTERNAL_ERROR") {
            container.logger.debug({ code, message: first.message }, "GraphQL client error");
            return;
          }
        }
        container.logger.error({ args }, "yoga error");
      },
    },
    maskedErrors: {
      maskError(error, message, isDev) {
        const original =
          error instanceof Error && "originalError" in error
            ? ((error as { originalError?: unknown }).originalError ?? error)
            : error;

        // Domain / client GraphQL errors — return cleanly, no error-level log
        if (
          original instanceof ZodError ||
          original instanceof GraphQLError ||
          isExpectedGraphQLError(original) ||
          isExpectedGraphQLError(error)
        ) {
          return mapUnknownError(original);
        }

        if (error instanceof GraphQLError) {
          const code = error.extensions?.code;
          if (code && code !== "INTERNAL_ERROR") {
            return error;
          }
        }

        container.logger.error({ err: error }, "GraphQL unexpected error");
        if (isDev && error instanceof Error && !(error instanceof GraphQLError)) {
          return new GraphQLError(error.message, {
            extensions: { code: "INTERNAL_ERROR" },
          });
        }
        return new GraphQLError(message, {
          extensions: { code: "INTERNAL_ERROR" },
        });
      },
    },
    plugins: [
      // §22.2 per-operation request count, latency, and error rate. Registered first so it
      // wraps every later plugin's effect on the result.
      createOperationMetricsPlugin(container.metrics),
      {
        onParams({ params, context, setResult }) {
          const ctx = context as GraphQLContext | undefined;
          try {
            assertAnonymousPersistedQuery(params.query, {
              enforced: enforcedPersisted,
              isAuthenticated: !!ctx?.user,
            });
          } catch (e) {
            const err = e as Error & { extensions?: Record<string, unknown> };
            setResult({
              errors: [
                new GraphQLError(err.message, {
                  extensions: err.extensions ?? { code: "PERSISTED_QUERY_NOT_FOUND" },
                }),
              ],
            });
          }
        },
        onValidate({
          addValidationRule,
          context,
        }: {
          addValidationRule: (rule: ValidationRule) => void;
          context: unknown;
        }) {
          const ctx = context as GraphQLContext | undefined;
          const authed = !!ctx?.user;
          const maxDepth = authed
            ? container.config.GRAPHQL_MAX_DEPTH
            : container.config.GRAPHQL_MAX_DEPTH_ANONYMOUS;
          const maxCost = authed
            ? container.config.GRAPHQL_MAX_COST
            : container.config.GRAPHQL_MAX_COST_ANONYMOUS;
          addValidationRule(depthLimit(maxDepth));
          addValidationRule(createQueryCostRule({ maxCost }));
          if (!allowIntrospection) {
            addValidationRule(createIntrospectionRule());
          }
        },
      },
    ],
  });

  const app = new Elysia()
    .onError(({ error, set, code }) => {
      if (code === "NOT_FOUND") {
        set.status = 404;
        return { error: "not_found" };
      }
      // GraphQL domain errors must not become 500 noise if they surface here
      if (isExpectedGraphQLError(error)) {
        set.status = 200;
        return {
          errors: [
            {
              message: error instanceof Error ? error.message : "Request error",
              extensions: (error as { extensions?: Record<string, unknown> }).extensions,
            },
          ],
        };
      }
      container.logger.error({ err: error }, "Unhandled error");
      set.status = 500;
      return { error: "internal_error" };
    })
    .get("/health/live", () => ({ status: "ok" as const, service: "api" as const }))
    .get("/metrics", ({ set }) => {
      // Sampled at scrape time so pool numbers match the moment the collector reads them.
      sampleConnectionPool(container.metrics);
      set.headers["content-type"] = "text/plain; version=0.0.4; charset=utf-8";
      return container.metrics.renderPrometheus();
    })
    .get("/health/ready", async ({ set }) => {
      try {
        await container.prisma.$queryRaw`SELECT 1`;
        const pong = await container.cacheRedis.ping();
        const spong = await container.sessionRedis.ping();
        const qpong = await container.queueRedis.ping();
        const rpong = await container.realtimeRedis.ping();
        if (
          pong !== "PONG" ||
          spong !== "PONG" ||
          qpong !== "PONG" ||
          rpong !== "PONG"
        ) {
          set.status = 503;
          return { status: "not_ready" as const, redis: false as const };
        }
        return {
          status: "ready" as const,
          db: true as const,
          redisCache: true as const,
          redisSession: true as const,
          redisQueue: true as const,
          redisRealtime: true as const,
          oauth: {
            google: isConfiguredSecret(container.config.GOOGLE_CLIENT_ID),
            github: isConfiguredSecret(container.config.GITHUB_CLIENT_ID),
          },
          email: isConfiguredSecret(container.config.RESEND_API_KEY),
          cloudinary: isConfiguredSecret(container.config.CLOUDINARY_CLOUD_NAME),
        };
      } catch (error) {
        container.logger.error({ err: error }, "Readiness check failed");
        set.status = 503;
        return { status: "not_ready" as const };
      }
    })
    /**
     * Resend delivery webhook (§12).
     *
     * Authenticated by the Svix signature over the raw body — no session, no cookie — so it
     * is deliberately outside the CSRF and Origin machinery, which exists for browser
     * surfaces. The raw body must be read before any parsing so the signature covers exactly
     * the bytes the provider signed.
     */
    .post("/webhooks/resend", async ({ request, set }) => {
      const rawBody = await request.text();
      const result = await handleResendWebhook(
        {
          secret: container.config.RESEND_WEBHOOK_SECRET,
          codeDigestSecret: container.config.CODE_DIGEST_SECRET,
          store: container.emailDeliveryEventStore,
          ids: container.idGenerator,
          logger: container.logger,
          metrics: container.metrics,
        },
        {
          rawBody,
          headers: {
            svixId: request.headers.get("svix-id"),
            svixTimestamp: request.headers.get("svix-timestamp"),
            svixSignature: request.headers.get("svix-signature"),
          },
        },
      );
      set.status = result.status;
      return result.body;
    })
    .get("/auth/oauth/google/callback", async ({ request, query, set }) => {
      return handleOAuthCallback(
        container,
        request,
        set,
        "GOOGLE",
        query as Record<string, string | undefined>,
      );
    })
    .get("/auth/oauth/github/callback", async ({ request, query, set }) => {
      return handleOAuthCallback(
        container,
        request,
        set,
        "GITHUB",
        query as Record<string, string | undefined>,
      );
    })
    .options("/graphql", ({ request }) => {
      const corsHeaders = buildGraphqlCorsHeaders(
        request,
        graphqlTrustedOrigins,
      );
      if (!corsHeaders) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, { status: 204, headers: corsHeaders });
    })
    .all("/graphql", async ({ request, set }) => {
      const corsHeaders = buildGraphqlCorsHeaders(
        request,
        graphqlTrustedOrigins,
      );
      if (!corsHeaders) {
        set.status = 403;
        set.headers["content-type"] = "application/json";
        return JSON.stringify({
          errors: [
            {
              message: "Forbidden origin",
              extensions: { code: "FORBIDDEN" },
            },
          ],
        });
      }

      // Cookie-session mutations: require CSRF header + trusted Origin allowlist
      try {
        const cookieName = container.config.SESSION_COOKIE_NAME;
        const hasSessionCookie = (request.headers.get("cookie") ?? "").includes(
          `${cookieName}=`,
        );
        let isMutation = false;
        if (request.method === "POST") {
          const clone = request.clone();
          const body = (await clone.json().catch(() => null)) as {
            query?: string;
          } | null;
          isMutation = /\bmutation\b/i.test(body?.query ?? "");
        }
        const { assertCsrfForGraphQL } = await import("../interfaces/http/csrf");
        assertCsrfForGraphQL({
          method: request.method,
          headers: request.headers,
          trustedOrigins: graphqlTrustedOrigins,
          isMutation,
          hasSessionCookie,
          nodeEnv: container.config.NODE_ENV,
        });
      } catch (csrfError) {
        if (csrfError instanceof GraphQLError) {
          set.status = 403;
          set.headers["content-type"] = "application/json";
          return JSON.stringify({
            errors: [
              {
                message: csrfError.message,
                extensions: csrfError.extensions,
              },
            ],
          });
        }
        throw csrfError;
      }

      const response = await yoga.fetch(request);

      const req = request as Request & {
        __setSessionId?: string;
        __clearSession?: boolean;
      };
      const headers = new Headers(response.headers);
      for (const [key, value] of corsHeaders.entries()) {
        headers.set(key, value);
      }
      if (req.__setSessionId) {
        headers.append(
          "Set-Cookie",
          buildSessionCookie(container.config, req.__setSessionId),
        );
      }
      if (req.__clearSession) {
        headers.append("Set-Cookie", clearSessionCookie(container.config));
      }

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    })
    .get("/", () => ({
      name: container.config.APP_NAME,
      graphql: "/graphql",
      health: "/health/live",
      ready: "/health/ready",
      /** Preferred: GraphQL Subscriptions over SSE (Yoga). */
      realtime: {
        transport: "graphql-sse",
        subscription: "challengeRealtime(challengeId: ID!)",
      },
    }));

  const port = container.config.PORT;
  const server = app.listen({
    port,
    maxRequestBodySize: container.config.HTTP_MAX_BODY_BYTES,
  });
  container.logger.info(
    {
      port,
      url: `http://localhost:${port}/graphql`,
      metrics: `http://localhost:${port}/metrics`,
      persistedQueries: enforcedPersisted,
      introspection: allowIntrospection,
    },
    "Innovation Platform API started",
  );

  // Avoid unused import lint in some configs
  void hashQueryDocument;

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    container.logger.info({ signal }, "API shutting down gracefully");
    try {
      // Stop accepting new connections
      await server.stop();
    } catch (err) {
      container.logger.warn({ err }, "Error while stopping HTTP server");
    }
    await container.dispose();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

/** Treat empty / obvious placeholders as not configured for readiness probes. */
function isConfiguredSecret(value: string | undefined): boolean {
  if (!value || value.trim().length === 0) return false;
  const lower = value.toLowerCase();
  return !(
    lower.includes("changeme") ||
    lower.includes("placeholder") ||
    lower.includes("your_") ||
    lower === "xxx" ||
    lower === "todo"
  );
}

function buildGraphqlCorsHeaders(
  request: Request,
  trustedOrigins: ReadonlyArray<string>,
): Headers | null {
  const origin = request.headers.get("origin");
  const headers = new Headers({
    Vary: "Origin",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers":
      "content-type, x-graphql-csrf, x-requested-with",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  });
  if (!origin) return headers;

  let normalizedOrigin: string;
  try {
    normalizedOrigin = new URL(origin).origin;
  } catch {
    return null;
  }
  const allowed = trustedOrigins.some((trusted) => {
    try {
      return new URL(trusted).origin === normalizedOrigin;
    } catch {
      return false;
    }
  });
  if (!allowed) return null;
  headers.set("Access-Control-Allow-Origin", normalizedOrigin);
  return headers;
}

async function assertDatabaseSchemaCompatible(
  container: ReturnType<typeof createContainer>,
): Promise<void> {
  const rows = await container.prisma.$queryRaw<
    Array<{
      challengeColumnPresent: boolean;
      registrationTablesPresent: boolean;
      outboxAppendFunctionPresent: boolean;
    }>
  >`
    SELECT
      EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'challenges'
          AND column_name = 'administrative_status'
      ) AS "challengeColumnPresent",
      (
        to_regclass('public.registration_form_versions') IS NOT NULL
        AND to_regclass('public.challenge_terms_versions') IS NOT NULL
      ) AS "registrationTablesPresent",
      to_regprocedure('app_security.append_outbox_event(jsonb)') IS NOT NULL
        AS "outboxAppendFunctionPresent"
  `;
  if (
    rows[0]?.challengeColumnPresent &&
    rows[0]?.registrationTablesPresent &&
    rows[0]?.outboxAppendFunctionPresent
  ) {
    return;
  }

  await container.dispose();
  throw new Error(
    "Database schema is out of date for this backend build. " +
      "Run `bun run db:migrate:deploy` with DATABASE_URL_MIGRATE set to the migration-owner URL.",
  );
}

async function handleOAuthCallback(
  container: ReturnType<typeof createContainer>,
  request: Request,
  set: { headers: Record<string, string | number>; status?: number | string },
  provider: "GOOGLE" | "GITHUB",
  query: Record<string, string | undefined>,
) {
  if (
    (provider === "GOOGLE" && !isConfiguredSecret(container.config.GOOGLE_CLIENT_ID)) ||
    (provider === "GITHUB" && !isConfiguredSecret(container.config.GITHUB_CLIENT_ID))
  ) {
    set.status = 503;
    return { error: "oauth_not_configured", provider };
  }

  const code = query.code;
  const state = query.state;
  if (!code || !state) {
    set.status = 400;
    return { error: "missing_code_or_state" };
  }

  const stateKey = `oauth:state:${state}`;
  const stored = await container.cacheRedis.get(stateKey);
  await container.cacheRedis.del(stateKey);
  if (!stored) {
    set.status = 400;
    return { error: "invalid_state" };
  }

  let codeVerifier = "";
  let intent: "LOGIN" | "LINK" = "LOGIN";
  let linkUserId: string | null = null;
  try {
    const parsed = JSON.parse(stored) as {
      provider?: string;
      codeVerifier?: string;
      intent?: string;
      linkUserId?: string | null;
    };
    if (parsed.provider && parsed.provider !== provider) {
      set.status = 400;
      return { error: "state_provider_mismatch" };
    }
    codeVerifier = parsed.codeVerifier ?? "";
    // Intent comes only from the single-use server-side state entry, which was written
    // after a recent-auth check. A link callback can therefore never be forged from a
    // login redirect, and vice versa.
    if (parsed.intent === "LINK" && parsed.linkUserId) {
      intent = "LINK";
      linkUserId = parsed.linkUserId;
    }
  } catch {
    set.status = 400;
    return { error: "invalid_state" };
  }
  if (!codeVerifier) {
    set.status = 400;
    return { error: "missing_pkce_verifier" };
  }

  const oauth = provider === "GOOGLE" ? container.googleOAuth : container.githubOAuth;

  if (intent === "LINK" && linkUserId) {
    try {
      const profile = await oauth.exchangeCode(code, codeVerifier);
      const pepper = container.config.CODE_DIGEST_SECRET;
      const linked = await container.linkOAuthProvider.execute({
        userId: linkUserId,
        profile,
        ipHash: privacyHash(
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
            request.headers.get("x-real-ip"),
          pepper,
        ),
        userAgentHash: privacyHash(request.headers.get("user-agent"), pepper),
      });
      if (!linked.ok) {
        set.headers["Location"] =
          `${container.config.APP_URL}/settings/security?link_error=${encodeURIComponent(
            String(linked.error.details?.code ?? linked.error.code),
          )}`;
        set.status = 302;
        return;
      }
      // Linking never mints a session — the caller is already signed in.
      set.headers["Location"] =
        `${container.config.APP_URL}/settings/security?linked=${provider.toLowerCase()}`;
      set.status = 302;
      return;
    } catch (error) {
      container.logger.error({ err: error, provider }, "OAuth link callback failed");
      set.status = 502;
      return { error: "oauth_exchange_failed" };
    }
  }

  try {
    const profile = await oauth.exchangeCode(code, codeVerifier);
    const result = await container.completeOAuthLogin.execute({
      profile,
      userAgent: request.headers.get("user-agent"),
      ipAddress:
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        request.headers.get("x-real-ip"),
      slidingTtlSeconds: container.config.SESSION_SLIDING_TTL_SECONDS,
      absoluteTtlSeconds: container.config.SESSION_ABSOLUTE_TTL_SECONDS,
      superadminEmails: container.config.SUPERADMIN_EMAILS,
    });

    if (!result.ok) {
      set.status = 400;
      return { error: result.error.code, message: result.error.message };
    }

    set.headers["Set-Cookie"] = buildSessionCookie(
      container.config,
      result.value.session.id,
    );
    set.headers["Location"] = `${container.config.APP_URL}/`;
    set.status = 302;
    return;
  } catch (error) {
    container.logger.error({ err: error, provider }, "OAuth callback failed");
    set.status = 502;
    return { error: "oauth_exchange_failed" };
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
