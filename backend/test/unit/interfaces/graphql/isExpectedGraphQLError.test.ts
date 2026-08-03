import { describe, expect, test } from "bun:test";
import { GraphQLError } from "graphql";
import { isExpectedGraphQLError } from "../../../../src/interfaces/graphql/errors/isExpectedGraphQLError";

describe("isExpectedGraphQLError", () => {
  test("recognizes UNAUTHORIZED GraphQLError", () => {
    const e = new GraphQLError("Not authenticated", {
      extensions: { code: "UNAUTHORIZED" },
    });
    expect(isExpectedGraphQLError(e)).toBe(true);
  });

  test("recognizes UNAUTHENTICATED", () => {
    const e = new GraphQLError("Not authenticated", {
      extensions: { code: "UNAUTHENTICATED" },
    });
    expect(isExpectedGraphQLError(e)).toBe(true);
  });

  test("does not treat INTERNAL_ERROR as expected", () => {
    const e = new GraphQLError("boom", {
      extensions: { code: "INTERNAL_ERROR" },
    });
    expect(isExpectedGraphQLError(e)).toBe(false);
  });

  test("plain errors are not expected", () => {
    expect(isExpectedGraphQLError(new Error("db down"))).toBe(false);
  });

  test("any domain-originated failure is expected, whatever its product code", () => {
    // The classifier must not depend on an allowlist of product codes. The platform emits well
    // over fifty and every use case may add more; a code missing from a list would be logged as
    // a server error with a stack trace, which is exactly backwards for a deliberate refusal.
    for (const code of [
      "TEAM_ROSTER_LOCKED",
      "SUBMISSION_WINDOW_CLOSED",
      "PASSWORD_COMPROMISED",
      "SLUG_RESERVED",
      "LAST_LOGIN_METHOD",
      "A_CODE_INVENTED_AFTER_THIS_TEST_WAS_WRITTEN",
    ]) {
      const error = new GraphQLError("refused", {
        extensions: { code, domainCode: "CONFLICT", details: null },
      });
      expect(isExpectedGraphQLError(error)).toBe(true);
    }
  });

  test("VERSION_CONFLICT and IDEMPOTENCY_CONFLICT are client faults, not server errors", () => {
    for (const code of ["VERSION_CONFLICT", "IDEMPOTENCY_CONFLICT"]) {
      const error = new GraphQLError("stale", {
        extensions: { code, domainCode: "CONFLICT" },
      });
      expect(isExpectedGraphQLError(error)).toBe(true);
    }
  });

  test("a domainCode does not launder a genuine internal fault", () => {
    // `mapUnknownError` emits INTERNAL_ERROR for real faults. Those must keep their stack
    // traces even if something upstream also attached a domainCode.
    const error = new GraphQLError("Unexpected error", {
      extensions: { code: "INTERNAL_ERROR", domainCode: "CONFLICT" },
    });
    expect(isExpectedGraphQLError(error)).toBe(false);
  });

  test("a wrapped domain failure is recognised through originalError", () => {
    const inner = new GraphQLError("refused", {
      extensions: { code: "TEAM_CAPACITY_REACHED", domainCode: "CONFLICT" },
    });
    const wrapped = new GraphQLError("refused", { originalError: inner });
    expect(isExpectedGraphQLError(wrapped)).toBe(true);
  });

  test("transport-level protection codes stay recognised", () => {
    for (const code of [
      "QUERY_COST_EXCEEDED",
      "PERSISTED_QUERY_REQUIRED",
      "INTROSPECTION_DISABLED",
      "CAPTCHA_FAILED",
    ]) {
      const error = new GraphQLError("refused", { extensions: { code } });
      expect(isExpectedGraphQLError(error)).toBe(true);
    }
  });
});
