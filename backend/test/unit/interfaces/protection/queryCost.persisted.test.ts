import { describe, expect, test } from "bun:test";
import {
  parse,
  validate,
  buildSchema,
  type GraphQLSchema,
} from "graphql";
import { createQueryCostRule } from "../../../../src/interfaces/graphql/protection/queryCost";
import {
  hashQueryDocument,
  isPersistedQueryAllowed,
  normalizeQuery,
  ANONYMOUS_PERSISTED_QUERY_HASHES,
} from "../../../../src/interfaces/graphql/protection/persistedQueries";

const schema: GraphQLSchema = buildSchema(`
  type Query {
    me: User
    members: [User!]!
    tickets: [Ticket!]!
  }
  type User { id: ID! name: String! }
  type Ticket { id: ID! }
`);

describe("createQueryCostRule", () => {
  test("allows cheap query under limit", () => {
    const doc = parse(`{ me { id name } }`);
    const errors = validate(schema, doc, [createQueryCostRule({ maxCost: 10 })]);
    expect(errors).toHaveLength(0);
  });

  test("rejects expensive list fan-out", () => {
    const doc = parse(`{ members { id name } tickets { id } }`);
    const errors = validate(schema, doc, [createQueryCostRule({ maxCost: 5, listMultiplier: 10 })]);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]!.extensions?.code).toBe("QUERY_COST_EXCEEDED");
  });
});

describe("persistedQueries", () => {
  test("normalize collapses whitespace", () => {
    expect(normalizeQuery("{\n  _health  \n}")).toBe("{ _health }");
  });

  test("hash is stable", () => {
    const a = hashQueryDocument("{ me { id } }");
    const b = hashQueryDocument("{\n  me { id }\n}");
    expect(a).toBe(b);
    expect(a).toHaveLength(64);
  });

  test("authenticated always allowed when enforced", () => {
    expect(
      isPersistedQueryAllowed("deadbeef", {
        enforced: true,
        isAuthenticated: true,
      }),
    ).toBe(true);
  });

  test("anonymous denied when enforced and hash not listed", () => {
    expect(
      isPersistedQueryAllowed("deadbeef", {
        enforced: true,
        isAuthenticated: false,
      }),
    ).toBe(false);
  });

  test("anonymous allowed when not enforced", () => {
    expect(
      isPersistedQueryAllowed("deadbeef", {
        enforced: false,
        isAuthenticated: false,
      }),
    ).toBe(true);
  });

  test("allow-list membership", () => {
    const h = hashQueryDocument("{ _health }");
    ANONYMOUS_PERSISTED_QUERY_HASHES.add(h);
    try {
      expect(
        isPersistedQueryAllowed(h, { enforced: true, isAuthenticated: false }),
      ).toBe(true);
    } finally {
      ANONYMOUS_PERSISTED_QUERY_HASHES.delete(h);
    }
  });
});
