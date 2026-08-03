import { describe, expect, it } from "vitest";
import {
  fieldErrorsFromGraphql,
  mapGraphqlError,
  mapGraphqlErrorCode,
  mapGraphqlErrorDetailed,
} from "@/lib/errors/map-graphql-error";

/**
 * These assertions use the codes the backend actually puts on the wire.
 *
 * An earlier revision of this file asserted against `RATE_LIMIT` and `VALIDATION` — the
 * backend's *internal* `DomainError` codes, which `publicErrorCode()` renames to
 * `RATE_LIMITED` and `VALIDATION_FAILED` before the response leaves the server. Because the
 * mapper was keyed the same wrong way, the test passed while the product showed
 * "Something went wrong" for every form validation failure and every rate limit.
 *
 * A test that agrees with the code and disagrees with reality is worse than no test, so the
 * cases below deliberately pin both directions: the real codes work, and the internal names
 * are *not* quietly accepted.
 */

function graphqlError(
  code: string,
  message = "Something failed",
  details?: Array<{ path?: string; message: string }>,
  extra: Record<string, unknown> = {},
) {
  return {
    response: {
      errors: [{ message, extensions: { code, ...(details ? { details } : {}), ...extra } }],
    },
  };
}

describe("mapGraphqlError", () => {
  it("maps the rate-limit code the backend actually sends", () => {
    const err = graphqlError("RATE_LIMITED", "Too many requests");
    expect(mapGraphqlErrorCode(err)).toBe("RATE_LIMITED");
    expect(mapGraphqlError(err)).toMatch(/wait/i);

    const mapped = mapGraphqlErrorDetailed(err);
    expect(mapped.title).toBe("Too many attempts");
    // A rate limit *is* retryable, but only after waiting — the copy has to say so rather
    // than inviting an immediate retry into the limiter.
    expect(mapped.retryable).toBe(true);
  });

  it("surfaces field errors for the validation code the backend actually sends", () => {
    const err = graphqlError("VALIDATION_FAILED", "Validation failed", [
      { path: "email", message: "Invalid email format" },
    ]);
    expect(mapGraphqlError(err)).toBe("Invalid email format");
    expect(fieldErrorsFromGraphql(err).email).toBe("Invalid email format");
    expect(mapGraphqlErrorDetailed(err).retryable).toBe(false);
  });

  it("does not treat the backend's internal code names as known", () => {
    // These never reach a client. Mapping them would look correct in review and never fire.
    for (const internal of ["VALIDATION", "RATE_LIMIT", "PRECONDITION", "INVARIANT"]) {
      const mapped = mapGraphqlErrorDetailed(graphqlError(internal));
      expect({ internal, title: mapped.title }).toEqual({
        internal,
        title: "Something went wrong",
      });
    }
  });

  it("collects multiple field errors and joins them into one summary", () => {
    const err = graphqlError("VALIDATION_FAILED", "Validation failed", [
      { path: "email", message: "Invalid email format" },
      { path: "displayName", message: "Too short" },
    ]);
    const mapped = mapGraphqlErrorDetailed(err);
    expect(mapped.fieldErrors).toEqual({
      email: "Invalid email format",
      displayName: "Too short",
    });
    expect(mapped.message).toContain("Invalid email format");
    expect(mapped.message).toContain("Too short");
  });

  it("marks reauth for session and freshness failures, and only those", () => {
    expect(mapGraphqlErrorDetailed(graphqlError("UNAUTHENTICATED")).reauth).toBe(true);
    // A valid session that is simply not fresh enough. The UI must prompt in place rather
    // than bounce to the login page and lose whatever the user was doing.
    expect(mapGraphqlErrorDetailed(graphqlError("RECENT_AUTH_REQUIRED")).reauth).toBe(true);
    expect(mapGraphqlErrorDetailed(graphqlError("FORBIDDEN")).reauth).toBe(false);
    expect(mapGraphqlErrorDetailed(graphqlError("NOT_FOUND")).reauth).toBe(false);
  });

  it("never echoes an internal fault message to the user", () => {
    const err = graphqlError("INTERNAL_ERROR", "Unexpected error");
    const mapped = mapGraphqlErrorDetailed(err);
    expect(mapped.message).not.toContain("Unexpected error");
    expect(mapped.message).toMatch(/try again/i);
  });

  it("prefers the backend's own message where it is specific and safe", () => {
    // The server knows which of several conditions failed; a generic local string would
    // discard that. `QUOTA_EXCEEDED` has no preferLocalMessage, so the server text wins.
    const err = graphqlError("QUOTA_EXCEEDED", "Challenge limit reached for this plan");
    expect(mapGraphqlError(err)).toBe("Challenge limit reached for this plan");
  });

  it("carries retryAfterSeconds through so the UI can count down", () => {
    const err = graphqlError("RATE_LIMITED", "Too many requests", undefined, {
      retryAfterSeconds: 42,
    });
    expect(mapGraphqlErrorDetailed(err).retryAfterSeconds).toBe(42);
  });

  it("falls back safely for a code it has never seen", () => {
    const mapped = mapGraphqlErrorDetailed(graphqlError("SOMETHING_NEW_ENTIRELY"));
    expect(mapped.code).toBe("SOMETHING_NEW_ENTIRELY");
    expect(mapped.title).toBe("Something went wrong");
    expect(mapped.fieldErrors).toEqual({});
  });

  it("handles a non-GraphQL failure without throwing", () => {
    // A network error or an aborted fetch reaches the same call sites.
    const mapped = mapGraphqlErrorDetailed(new Error("network down"));
    expect(mapped.code).toBe("INTERNAL_ERROR");
    expect(mapped.message).toMatch(/try again/i);
  });
});
