import { describe, expect, test } from "bun:test";
import { access } from "node:fs/promises";
import { isObjectType } from "graphql";
import { createSchema } from "../../src/interfaces/graphql/schema";
import {
  GRAPHQL_OPERATION_COVERAGE,
  UNIVERSAL_SCENARIOS,
  scenarioMatrix,
} from "./graphqlOperationCoverage";

function schemaOperations(): string[] {
  const schema = createSchema();
  return (["Query", "Mutation", "Subscription"] as const)
    .flatMap((root) => {
      const type = schema.getType(root);
      if (!type || !("getFields" in type)) return [];
      return Object.keys(type.getFields()).map((field) => `${root}.${field}`);
    })
    .sort();
}

describe("GraphQL operation coverage matrix", () => {
  test("catalogues every operation exactly once", () => {
    expect(Object.keys(GRAPHQL_OPERATION_COVERAGE).sort()).toEqual(
      schemaOperations(),
    );
  });

  test("classifies all 24 universal scenarios for every operation", () => {
    for (const [operation, coverage] of Object.entries(
      GRAPHQL_OPERATION_COVERAGE,
    )) {
      const matrix = scenarioMatrix(coverage);
      expect(Object.keys(matrix).sort(), operation).toEqual(
        [...UNIVERSAL_SCENARIOS].sort(),
      );
      for (const scenario of UNIVERSAL_SCENARIOS) {
        const disposition = matrix[scenario];
        expect(disposition.rationale.length, `${operation}:${scenario}`).toBeGreaterThan(0);
        expect(
          disposition.enforcedBy.length,
          `${operation}:${scenario}`,
        ).toBeGreaterThan(0);
      }
    }
  });

  test("all executable coverage owners exist", async () => {
    const owners = new Set(
      Object.values(GRAPHQL_OPERATION_COVERAGE).map((entry) => entry.owner),
    );
    for (const coverage of Object.values(GRAPHQL_OPERATION_COVERAGE)) {
      for (const disposition of Object.values(scenarioMatrix(coverage))) {
        if (disposition.applicable) owners.add(disposition.enforcedBy);
      }
    }

    for (const owner of owners) {
      await access(owner);
    }
  });

  test("all schema fields have executable resolvers", () => {
    const schema = createSchema();
    for (const operation of schemaOperations()) {
      const [root, fieldName] = operation.split(".");
      const type = schema.getType(root!);
      if (!type || !isObjectType(type)) throw new Error(`${root} missing`);
      const field = type.getFields()[fieldName!];
      expect(field, operation).toBeDefined();
      expect(
        typeof field?.resolve === "function" ||
          typeof field?.subscribe === "function",
        operation,
      ).toBe(true);
    }
  });
});
