import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  getNamedType,
  graphql,
  isEnumType,
  isInputObjectType,
  isListType,
  isNonNullType,
  isObjectType,
  isScalarType,
  type GraphQLInputType,
  type GraphQLOutputType,
} from "graphql";
import {
  createContainer,
  type AppContainer,
} from "../../src/composition-root/container";
import { buildGraphQLContext } from "../../src/interfaces/graphql/context/buildContext";
import { createSchema } from "../../src/interfaces/graphql/schema";
import { GRAPHQL_OPERATION_COVERAGE } from "../contract/graphqlOperationCoverage";
import { ensureTestInfra } from "../helpers/ensureInfra";

const TEST_ID = "00000000-0000-4000-8000-000000000001";

describe("GraphQL operation security sweep", () => {
  let container: AppContainer;

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
  });

  afterAll(async () => {
    if (container) await container.dispose();
  });

  test(
    "every protected query and mutation denies or returns no private state without a session",
    async () => {
      const schema = createSchema();
        const context = await buildGraphQLContext(
        new Request("http://localhost/graphql"),
        container,
      );
      const protectedOperations = Object.entries(GRAPHQL_OPERATION_COVERAGE)
        .filter(
          ([operation, coverage]) =>
            !operation.startsWith("Subscription.") &&
            (coverage.access === "AUTHENTICATED" || coverage.access === "PLATFORM"),
        )
        .map(([operation]) => operation);

      for (const operation of protectedOperations) {
        const [rootName, fieldName] = operation.split(".") as [
          "Query" | "Mutation",
          string,
        ];
        const root = schema.getType(rootName);
        if (!root || !isObjectType(root)) throw new Error(`${rootName} missing`);
        const field = root.getFields()[fieldName];
        if (!field) throw new Error(`${operation} missing`);

        const requiredArgs = field.args.filter((arg) => isNonNullType(arg.type));
        const variables: Record<string, unknown> = {};
        const definitions = requiredArgs.map((arg) => {
          variables[arg.name] = inputValue(arg.type, arg.name);
          return `$${arg.name}: ${String(arg.type)}`;
        });
        const argumentsSource = requiredArgs
          .map((arg) => `${arg.name}: $${arg.name}`)
          .join(", ");
        const selection = selectionFor(field.type);
        const source = `${rootName.toLowerCase()} AnonymousSweep${
          definitions.length ? `(${definitions.join(", ")})` : ""
        } { ${fieldName}${argumentsSource ? `(${argumentsSource})` : ""}${selection} }`;

        const result = await graphql({
          schema,
          source,
          variableValues: variables,
          contextValue: context,
        });
        const value = result.data?.[fieldName];
        const codes = result.errors?.map((error) => error.extensions?.code) ?? [];

        expect(
          value === null ||
            value === undefined ||
            (Array.isArray(value) && value.length === 0) ||
            codes.some((code) =>
              [
                "UNAUTHENTICATED",
                "FORBIDDEN",
                "NOT_FOUND",
                "TENANT_ACCESS_DENIED",
                "VALIDATION_FAILED",
              ].includes(String(code)),
            ),
          `${operation}: ${JSON.stringify(result)}`,
        ).toBe(true);
        expect(JSON.stringify(result), operation).not.toContain("INTERNAL_ERROR");
        expect(JSON.stringify(result), operation).not.toContain("Prisma");
        expect(JSON.stringify(result), operation).not.toContain("postgres");
      }
    },
    30_000,
  );

  test("a revoked opaque session is resolved as anonymous", async () => {
    const context = await buildGraphQLContext(
      new Request("http://localhost/graphql", {
        headers: {
          cookie: `${container.config.SESSION_COOKIE_NAME}=revoked-session-token`,
        },
      }),
      container,
    );

    expect(context.user).toBeNull();
    expect(context.sessionId).toBeNull();
  });
});

function inputValue(type: GraphQLInputType, fieldName: string): unknown {
  if (isNonNullType(type)) return inputValue(type.ofType, fieldName);
  if (isListType(type)) return [];
  const named = getNamedType(type);
  if (isEnumType(named)) return named.getValues()[0]?.value;
  if (isInputObjectType(named)) {
    return Object.fromEntries(
      Object.values(named.getFields())
        .filter((field) => isNonNullType(field.type))
        .map((field) => [field.name, inputValue(field.type, field.name)]),
    );
  }
  if (!isScalarType(named)) return null;
  if (named.name === "Int" || named.name === "Float") return 1;
  if (named.name === "Boolean") return false;
  if (named.name === "JSON") return {};
  if (named.name === "DateTime") return "2030-01-01T00:00:00.000Z";
  if (named.name === "ID" || fieldName.toLowerCase().endsWith("id")) return TEST_ID;
  if (fieldName.toLowerCase().includes("email")) return "anonymous@example.com";
  if (fieldName.toLowerCase().includes("password")) return "correct horse battery staple";
  if (fieldName.toLowerCase() === "code") return "000000";
  if (fieldName.toLowerCase().includes("url")) return "https://example.com/resource";
  if (fieldName.toLowerCase().includes("deadline")) {
    return "2030-01-01T00:00:00.000Z";
  }
  return "valid-value";
}

function selectionFor(type: GraphQLOutputType): string {
  const named = getNamedType(type);
  return isScalarType(named) || isEnumType(named) ? "" : " { __typename }";
}
