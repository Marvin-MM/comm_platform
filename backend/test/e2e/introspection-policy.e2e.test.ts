import { describe, expect, test } from "bun:test";
import { specifiedRules, validate, parse } from "graphql";
import { createSchema } from "../../src/interfaces/graphql/schema";
import {
  createIntrospectionRule,
  introspectionEnabled,
} from "../../src/interfaces/graphql/protection/introspection";

/**
 * Gate 7 — GraphQL introspection policy (§11).
 *
 * Exercises the validation rule against the real schema, which is what the server installs,
 * so the assertion covers the same code path a request takes.
 */
describe("introspection policy", () => {
  const schema = createSchema();

  function validateWithPolicy(query: string, allowIntrospection: boolean) {
    const document = parse(query);
    const rules = allowIntrospection
      ? specifiedRules
      : [...specifiedRules, createIntrospectionRule()];
    return validate(schema, document, rules);
  }

  test("__schema is refused when introspection is disabled", () => {
    const errors = validateWithPolicy("{ __schema { queryType { name } } }", false);
    expect(errors).toHaveLength(1);
    expect(errors[0]!.message).toBe("GraphQL introspection is disabled");
    expect(errors[0]!.extensions?.code).toBe("INTROSPECTION_DISABLED");
  });

  test("__type is refused when introspection is disabled", () => {
    const errors = validateWithPolicy('{ __type(name: "User") { name } }', false);
    expect(errors).toHaveLength(1);
    expect(errors[0]!.extensions?.code).toBe("INTROSPECTION_DISABLED");
  });

  test("a nested introspection field is refused too", () => {
    // A rule that only checked top-level selections would miss this.
    const errors = validateWithPolicy(
      "query Q { __schema { types { fields { name } } } }",
      false,
    );
    expect(errors.length).toBeGreaterThanOrEqual(1);
    expect(errors[0]!.extensions?.code).toBe("INTROSPECTION_DISABLED");
  });

  test("introspection inside a fragment is refused", () => {
    const errors = validateWithPolicy(
      "query Q { ...F } fragment F on Query { __schema { queryType { name } } }",
      false,
    );
    expect(errors.length).toBeGreaterThanOrEqual(1);
    expect(errors[0]!.extensions?.code).toBe("INTROSPECTION_DISABLED");
  });

  test("__typename stays available", () => {
    // Required for normal client cache behaviour, and it reveals nothing beyond the type of
    // a value the caller is already authorized to read.
    expect(validateWithPolicy("{ __typename }", false)).toEqual([]);
  });

  test("ordinary queries are unaffected", () => {
    expect(validateWithPolicy("{ _health }", false)).toEqual([]);
    expect(
      validateWithPolicy("{ publicOrganizations { edges { node { id } } } }", false),
    ).toEqual([]);
  });

  test("introspection is permitted when enabled", () => {
    expect(validateWithPolicy("{ __schema { queryType { name } } }", true)).toEqual([]);
  });

  test("the policy resolves as documented per environment", () => {
    expect(introspectionEnabled("auto", "development")).toBe(true);
    expect(introspectionEnabled("auto", "test")).toBe(true);
    // A public deployment does not advertise its full schema by default.
    expect(introspectionEnabled("auto", "production")).toBe(false);
    expect(introspectionEnabled("on", "production")).toBe(true);
    expect(introspectionEnabled("off", "development")).toBe(false);
  });
});
