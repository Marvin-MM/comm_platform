import { describe, expect, test } from "bun:test";
import { graphql } from "graphql";
import { createSchema } from "../../src/interfaces/graphql/schema";

describe("GraphQL executable schema e2e smoke", () => {
  test("serves the health query through the executable schema", async () => {
    const result = await graphql({
      schema: createSchema(),
      source: "query Health { _health }",
    });

    expect(result.errors).toBeUndefined();
    expect(result.data?._health).toBe("ok");
  });
});
