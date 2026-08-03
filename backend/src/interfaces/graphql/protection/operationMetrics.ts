import type { Plugin } from "graphql-yoga";
import type { Metrics } from "../../../domain/shared-kernel/ports/Metrics";
import { METRICS } from "../../../infrastructure/observability/metricNames";

/**
 * Per-operation GraphQL request metrics (§22.2): count, latency, and error rate.
 *
 * Labels are deliberately limited to the operation name, the operation type, and a coarse
 * result/error code. §22.1 forbids user ids, email addresses, codes, tokens, or arbitrary
 * GraphQL variables as labels; none of those are read here, and the metrics adapter
 * additionally sanitises anything that looks like an identifier.
 *
 * An unnamed operation reports as `anonymous` rather than being labelled with its document,
 * which would be unbounded.
 */
/** Error codes that represent an authorization refusal rather than a client mistake. */
const ACCESS_DENIED_CODES = new Set([
  "FORBIDDEN",
  "UNAUTHORIZED",
  "UNAUTHENTICATED",
  "NOT_FOUND_OR_FORBIDDEN",
]);

export function createOperationMetricsPlugin(metrics: Metrics): Plugin {
  // Start times keyed by the per-request context object, which Yoga gives us identity for.
  const started = new WeakMap<object, number>();

  return {
    onExecute({ args }) {
      const contextKey = args.contextValue as object | undefined;
      if (contextKey && typeof contextKey === "object") {
        started.set(contextKey, Date.now());
      }

      const operationName = normalizeOperationName(args.operationName);
      const operationType = resolveOperationType(args);

      return {
        onExecuteDone({ result }) {
          const startedAt =
            contextKey && typeof contextKey === "object"
              ? started.get(contextKey)
              : undefined;
          const durationMs = startedAt === undefined ? 0 : Date.now() - startedAt;

          // An AsyncIterable result is a subscription stream; its lifetime is the connection,
          // not a request, so it is counted on start and measured by the subscription gauges
          // rather than by request latency.
          const isStream =
            result !== null &&
            typeof result === "object" &&
            Symbol.asyncIterator in (result as object);

          const errors =
            !isStream && result && typeof result === "object" && "errors" in result
              ? ((result as { errors?: ReadonlyArray<unknown> }).errors ?? [])
              : [];

          metrics.inc(METRICS.graphqlOperationTotal, {
            operation: operationName,
            type: operationType,
            result: errors.length > 0 ? "error" : "ok",
          });

          if (!isStream) {
            metrics.observe(METRICS.graphqlOperationDurationMs, durationMs, {
              operation: operationName,
              type: operationType,
            });
          }

          for (const error of errors) {
            const code = errorCode(error);
            metrics.inc(METRICS.graphqlOperationErrorsTotal, {
              operation: operationName,
              code,
            });
            // §22.2 asks for RLS denials / access-denied domain events specifically. An RLS
            // denial surfaces as a hidden row and therefore as one of these codes, so
            // counting them here catches both application-level refusals and policy denials
            // without threading metrics through the pure error mapper.
            if (ACCESS_DENIED_CODES.has(code)) {
              metrics.inc(METRICS.accessDeniedTotal, {
                operation: operationName,
                code,
              });
            }
          }
        },
      };
    },
  };
}

function normalizeOperationName(name: string | null | undefined): string {
  if (!name) return "anonymous";
  // Operation names come from clients. Bound the shape so a hostile or generated name cannot
  // create unbounded series; the metrics adapter caps length and cardinality as well.
  return /^[A-Za-z_][A-Za-z0-9_]{0,50}$/.test(name) ? name : "invalid";
}

function resolveOperationType(args: {
  document?: unknown;
  operationName?: string | null;
}): string {
  const document = args.document as
    | { definitions?: ReadonlyArray<Record<string, unknown>> }
    | undefined;
  const definitions = document?.definitions ?? [];
  for (const definition of definitions) {
    if (definition.kind !== "OperationDefinition") continue;
    const nameNode = definition.name as { value?: string } | undefined;
    if (args.operationName && nameNode?.value !== args.operationName) continue;
    const operation = definition.operation;
    if (
      operation === "query" ||
      operation === "mutation" ||
      operation === "subscription"
    ) {
      return operation;
    }
  }
  return "unknown";
}

/**
 * Extracts a bounded error code. Falls back to the error's class name, never its message —
 * messages can embed identifiers and are unbounded.
 */
function errorCode(error: unknown): string {
  if (error && typeof error === "object") {
    const extensions = (error as { extensions?: { code?: unknown } }).extensions;
    if (extensions && typeof extensions.code === "string") {
      return extensions.code;
    }
    const name = (error as { name?: unknown }).name;
    if (typeof name === "string") return name;
  }
  return "UNKNOWN";
}
