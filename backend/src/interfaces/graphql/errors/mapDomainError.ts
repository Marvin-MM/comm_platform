import { GraphQLError } from "graphql";
import { ZodError } from "zod";
import type { DomainError } from "../../../domain/shared-kernel/errors/DomainError";

export function mapDomainError(error: DomainError): GraphQLError {
  const detailCode =
    error.details && typeof error.details.code === "string"
      ? error.details.code
      : null;
  const extensions: Record<string, unknown> = {
    // Prefer stable product error codes from details when present (§23.3)
    code: detailCode ?? publicErrorCode(error.code),
    domainCode: error.code,
    details: error.details ?? null,
  };

  return new GraphQLError(error.message, {
    extensions,
  });
}

export function mapUnknownError(error: unknown): GraphQLError {
  if (error instanceof GraphQLError) {
    return error;
  }
  if (error instanceof ZodError) {
    return new GraphQLError("Validation failed", {
      extensions: {
        code: "VALIDATION_FAILED",
        details: error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
    });
  }
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    "message" in error &&
    typeof (error as DomainError).code === "string" &&
    typeof (error as DomainError).message === "string" &&
    [
      "VALIDATION",
      "UNAUTHORIZED",
      "FORBIDDEN",
      "NOT_FOUND",
      "CONFLICT",
      "RATE_LIMIT",
      "INVARIANT",
      "PRECONDITION",
    ].includes((error as DomainError).code)
  ) {
    return mapDomainError(error as DomainError);
  }
  // Never leak raw infrastructure messages to clients
  return new GraphQLError("Unexpected error", {
    extensions: { code: "INTERNAL_ERROR" },
  });
}

function publicErrorCode(code: DomainError["code"]): string {
  switch (code) {
    case "VALIDATION":
      return "VALIDATION_FAILED";
    case "UNAUTHORIZED":
      return "UNAUTHENTICATED";
    case "RATE_LIMIT":
      return "RATE_LIMITED";
    case "PRECONDITION":
      return "CONFLICT";
    case "INVARIANT":
      return "CONFLICT";
    default:
      return code;
  }
}

export function assertOk<T>(
  result: { ok: true; value: T } | { ok: false; error: DomainError },
): T {
  if (!result.ok) {
    throw mapDomainError(result.error);
  }
  return result.value;
}
