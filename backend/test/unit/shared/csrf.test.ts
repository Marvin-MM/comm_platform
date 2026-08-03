import { describe, expect, test } from "bun:test";
import {
  assertCsrfForGraphQL,
  isGraphqlMutationDocument,
} from "../../../src/interfaces/http/csrf";

describe("CSRF guards", () => {
  test("detects mutation documents", () => {
    expect(isGraphqlMutationDocument("mutation { logout }")).toBe(true);
    expect(isGraphqlMutationDocument("{ me { id } }")).toBe(false);
  });

  test("allows unauthenticated mutations without CSRF header", () => {
    expect(() =>
      assertCsrfForGraphQL({
        method: "POST",
        headers: new Headers(),
        trustedOrigins: ["http://localhost:3000"],
        isMutation: true,
        hasSessionCookie: false,
        nodeEnv: "development",
      }),
    ).not.toThrow();
  });

  test("requires CSRF header when session cookie present", () => {
    expect(() =>
      assertCsrfForGraphQL({
        method: "POST",
        headers: new Headers({ origin: "http://localhost:3000" }),
        trustedOrigins: ["http://localhost:3000"],
        isMutation: true,
        hasSessionCookie: true,
        nodeEnv: "development",
      }),
    ).toThrow(/CSRF header/);
  });

  test("rejects untrusted origin", () => {
    expect(() =>
      assertCsrfForGraphQL({
        method: "POST",
        headers: new Headers({
          "x-graphql-csrf": "1",
          origin: "https://evil.example",
        }),
        trustedOrigins: ["http://localhost:3000"],
        isMutation: true,
        hasSessionCookie: true,
        nodeEnv: "development",
      }),
    ).toThrow(/Origin not allowed/);
  });

  test("accepts trusted origin with CSRF header", () => {
    expect(() =>
      assertCsrfForGraphQL({
        method: "POST",
        headers: new Headers({
          "x-graphql-csrf": "1",
          origin: "http://localhost:3000",
        }),
        trustedOrigins: ["http://localhost:3000"],
        isMutation: true,
        hasSessionCookie: true,
        nodeEnv: "development",
      }),
    ).not.toThrow();
  });
});
