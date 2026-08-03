import { GraphQLError } from "graphql";

/**
 * Client/domain failures that must not be logged as server errors.
 * (Stack dumps for unauthenticated app-shell queries were flooding `bun dev`.)
 *
 * Transport- and framework-level codes only. Domain failures are recognised structurally
 * instead — see `isDomainOriginated`. An allowlist of product codes would be wrong here: the
 * platform emits well over fifty of them, every new use case adds more, and a code missing
 * from the list gets logged as a server error with a stack trace. That inverts the intent,
 * because the codes most likely to be absent are the newest and therefore the most frequently
 * hit while a feature beds in.
 */
const EXPECTED_CODES = new Set([
  "UNAUTHORIZED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "VALIDATION",
  "VALIDATION_FAILED",
  "CONFLICT",
  "PRECONDITION",
  "RATE_LIMIT",
  "RATE_LIMITED",
  "QUOTA_EXCEEDED",
  // Thrown directly by the identity resolver rather than via a domain Result, so it carries
  // no `domainCode` and would not be recognised structurally.
  "CAPTCHA_FAILED",
  "PERSISTED_QUERY_NOT_FOUND",
  "PERSISTED_QUERY_REQUIRED",
  "QUERY_COST_EXCEEDED",
  "INTROSPECTION_DISABLED",
  "GRAPHQL_VALIDATION_FAILED",
  "GRAPHQL_PARSE_FAILED",
  "BAD_USER_INPUT",
]);

/**
 * True when the error came from a domain `Result`, whatever product code it carries.
 *
 * `mapDomainError` stamps `extensions.domainCode` with the originating `DomainError["code"]`
 * and nothing else does, so its presence is a reliable marker that a use case refused the
 * request deliberately. `INTERNAL_ERROR` is excluded deliberately: `mapUnknownError` emits it
 * for genuine faults, which must keep their stack traces.
 */
function isDomainOriginated(extensions: Readonly<Record<string, unknown>> | undefined): boolean {
  if (!extensions) return false;
  if (extensions.code === "INTERNAL_ERROR") return false;
  return typeof extensions.domainCode === "string";
}

export function isExpectedGraphQLError(error: unknown): boolean {
  if (!(error instanceof GraphQLError) && !(error instanceof Error)) {
    return false;
  }

  const gql =
    error instanceof GraphQLError
      ? error
      : error &&
          typeof error === "object" &&
          "originalError" in error &&
          (error as { originalError?: unknown }).originalError instanceof GraphQLError
        ? ((error as { originalError: GraphQLError }).originalError)
        : null;

  const candidate = gql ?? (error instanceof GraphQLError ? error : null);
  if (!candidate) {
    // Plain GraphQLError-like from Yoga
    if (error instanceof Error && error.name === "GraphQLError") {
      const ext = (error as Error & { extensions?: Record<string, unknown> }).extensions;
      if (ext?.code && EXPECTED_CODES.has(String(ext.code))) return true;
      if (isDomainOriginated(ext)) return true;
    }
    return false;
  }

  const code = candidate.extensions?.code;
  if (typeof code === "string" && EXPECTED_CODES.has(code)) return true;
  if (isDomainOriginated(candidate.extensions)) return true;

  // Nested original
  const original = candidate.originalError;
  if (original instanceof GraphQLError) {
    const oc = original.extensions?.code;
    if (typeof oc === "string" && EXPECTED_CODES.has(oc)) return true;
    if (isDomainOriginated(original.extensions)) return true;
  }

  return false;
}
