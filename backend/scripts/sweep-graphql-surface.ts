/**
 * Drives every root field in the schema against a running API and asserts each returns a
 * recognised shape or a *typed* error (§25 anonymous + authenticated sweep).
 *
 * The property under test is not "does the operation succeed" — most need fixtures this
 * script does not build — but "does every operation fail in a controlled, documented way".
 * An `INTERNAL_ERROR`, an ORM message, or a raw SQL/Redis/queue string reaching a client is a
 * defect regardless of which operation produced it. That is exactly how the `myWork`
 * transaction-timeout bug surfaced.
 *
 * Usage: API_URL=http://127.0.0.1:3500 bun run scripts/sweep-graphql-surface.ts
 */
import "dotenv/config";
import {
  getNamedType,
  isEnumType,
  isListType,
  isNonNullType,
  isScalarType,
  type GraphQLArgument,
  type GraphQLField,
  type GraphQLInputType,
} from "graphql";
import { createSchema } from "../src/interfaces/graphql/schema";

const API_BASE = process.env.API_URL ?? "http://127.0.0.1:3000";
const GQL = `${API_BASE.replace(/\/+$/, "")}/graphql`;
const APP_ORIGIN = process.env.APP_URL ?? "http://localhost:3000";

/** Placeholder ids: syntactically valid, guaranteed to match nothing. */
const SAMPLE_UUID = "00000000-0000-4000-8000-000000000000";

/** Error codes an unauthenticated or fixture-less caller may legitimately receive. */
const ACCEPTABLE_CODES = new Set([
  "UNAUTHENTICATED",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "VALIDATION_FAILED",
  "VALIDATION",
  "PRECONDITION",
  "CONFLICT",
  "RATE_LIMITED",
  "CAPTCHA_FAILED",
  "PERSISTED_QUERY_NOT_FOUND",
  "INTROSPECTION_DISABLED",
  "QUERY_TOO_COMPLEX",
  "GRAPHQL_VALIDATION_FAILED",
  "BAD_USER_INPUT",
]);

/** Substrings that must never reach a client (§11 error-detail leakage). */
const LEAK_PATTERNS: ReadonlyArray<[string, RegExp]> = [
  ["prisma", /prisma|PrismaClient/i],
  ["sql", /\bselect\b.*\bfrom\b|relation "|column "|syntax error at or near/i],
  ["postgres", /postgresql|pg_|ECONNREFUSED|role "/i],
  ["redis", /redis|ioredis|WRONGTYPE/i],
  ["queue", /bullmq|Job .* failed/i],
  ["stack", /\bat .*\(.*:\d+:\d+\)/],
  ["path", /\/home\/|node_modules/],
];

interface Outcome {
  readonly field: string;
  readonly kind: "query" | "mutation";
  readonly status: "ok" | "typed-error" | "PROBLEM";
  readonly detail: string;
}

const outcomes: Outcome[] = [];
const cookies = new Map<string, string>();

async function post(query: string): Promise<{
  httpStatus: number;
  body: { data?: Record<string, unknown>; errors?: Array<Record<string, unknown>> };
  raw: string;
}> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    // Mutations require the CSRF header and a trusted Origin.
    "x-graphql-csrf": "1",
    Origin: APP_ORIGIN,
  };
  if (cookies.size > 0) {
    headers.Cookie = [...cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  const response = await fetch(GQL, {
    method: "POST",
    headers,
    body: JSON.stringify({ query }),
  });
  const setCookie = response.headers.getSetCookie?.() ?? [];
  for (const entry of setCookie) {
    const pair = entry.split(";")[0]!;
    const eq = pair.indexOf("=");
    if (eq > 0) cookies.set(pair.slice(0, eq), pair.slice(eq + 1));
  }
  const raw = await response.text();
  try {
    return { httpStatus: response.status, body: JSON.parse(raw), raw };
  } catch {
    return { httpStatus: response.status, body: {}, raw };
  }
}

/** A syntactically valid literal for an argument, so validation is never what fails. */
function sampleLiteral(type: GraphQLInputType): string | null {
  if (isNonNullType(type)) return sampleLiteral(type.ofType);
  if (isListType(type)) {
    const inner = sampleLiteral(type.ofType);
    return inner === null ? "[]" : `[${inner}]`;
  }
  const named = getNamedType(type);
  if (isEnumType(named)) {
    const value = named.getValues()[0];
    return value ? value.name : null;
  }
  if (isScalarType(named)) {
    switch (named.name) {
      case "ID":
        return `"${SAMPLE_UUID}"`;
      case "String":
        return '"sweep"';
      case "Int":
        return "1";
      case "Float":
        return "1.0";
      case "Boolean":
        return "false";
      case "DateTime":
        return `"${new Date().toISOString()}"`;
      case "JSON":
        return "{}";
      default:
        return '"sweep"';
    }
  }
  // Input objects: fill required members recursively.
  const fields = "getFields" in named ? named.getFields() : {};
  const parts: string[] = [];
  for (const [name, field] of Object.entries(fields)) {
    const member = field as { type: GraphQLInputType };
    if (!isNonNullType(member.type)) continue;
    const literal = sampleLiteral(member.type);
    if (literal !== null) parts.push(`${name}: ${literal}`);
  }
  return `{${parts.join(", ")}}`;
}

function buildArgs(args: ReadonlyArray<GraphQLArgument>): string {
  const parts: string[] = [];
  for (const arg of args) {
    // Optional arguments are omitted so each operation is exercised at its minimum shape.
    if (!isNonNullType(arg.type)) continue;
    const literal = sampleLiteral(arg.type);
    if (literal !== null) parts.push(`${arg.name}: ${literal}`);
  }
  return parts.length > 0 ? `(${parts.join(", ")})` : "";
}

/** A minimal selection set: scalar leaves only, so the probe never explodes in breadth. */
function buildSelection(field: GraphQLField<unknown, unknown>, depth = 0): string {
  const named = getNamedType(field.type);
  if (isScalarType(named) || isEnumType(named)) return "";
  if (depth > 2) return "";
  const fields = "getFields" in named ? named.getFields() : {};
  const leaves: string[] = [];
  for (const [name, child] of Object.entries(fields)) {
    const childField = child as GraphQLField<unknown, unknown>;
    const childNamed = getNamedType(childField.type);
    if (isScalarType(childNamed) || isEnumType(childNamed)) {
      leaves.push(name);
      if (leaves.length >= 2) break;
    }
  }
  if (leaves.length === 0) {
    for (const [name, child] of Object.entries(fields)) {
      const nested = buildSelection(child as GraphQLField<unknown, unknown>, depth + 1);
      if (nested) {
        leaves.push(`${name} ${nested}`);
        break;
      }
    }
  }
  return leaves.length > 0 ? `{ ${leaves.join(" ")} }` : "{ __typename }";
}

function classify(
  field: string,
  kind: "query" | "mutation",
  result: Awaited<ReturnType<typeof post>>,
): Outcome {
  for (const [label, pattern] of LEAK_PATTERNS) {
    if (pattern.test(result.raw)) {
      return {
        field,
        kind,
        status: "PROBLEM",
        detail: `leaked ${label} detail: ${result.raw.slice(0, 160)}`,
      };
    }
  }
  const errors = result.body.errors ?? [];
  if (errors.length === 0) {
    return { field, kind, status: "ok", detail: `HTTP ${result.httpStatus}` };
  }
  const codes = errors.map((e) => {
    const extensions = e.extensions as { code?: unknown } | undefined;
    return typeof extensions?.code === "string" ? extensions.code : "NO_CODE";
  });
  const untyped = codes.filter((c) => !ACCEPTABLE_CODES.has(c));
  if (untyped.length > 0) {
    return {
      field,
      kind,
      status: "PROBLEM",
      detail: `untyped error ${untyped.join(",")}: ${String(errors[0]?.message).slice(0, 120)}`,
    };
  }
  return { field, kind, status: "typed-error", detail: codes.join(",") };
}

async function main(): Promise<void> {
  const schema = createSchema();
  const queryFields = schema.getQueryType()?.getFields() ?? {};
  const mutationFields = schema.getMutationType()?.getFields() ?? {};

  for (const [name, field] of Object.entries(queryFields)) {
    const document = `query { ${name}${buildArgs(field.args)} ${buildSelection(field)} }`;
    outcomes.push(classify(name, "query", await post(document)));
  }

  for (const [name, field] of Object.entries(mutationFields)) {
    const document = `mutation { ${name}${buildArgs(field.args)} ${buildSelection(field)} }`;
    outcomes.push(classify(name, "mutation", await post(document)));
  }

  const problems = outcomes.filter((o) => o.status === "PROBLEM");
  const byStatus = {
    ok: outcomes.filter((o) => o.status === "ok").length,
    typedError: outcomes.filter((o) => o.status === "typed-error").length,
    problems: problems.length,
  };

  console.log(
    `\nSwept ${outcomes.length} root fields ` +
      `(${Object.keys(queryFields).length} queries, ${Object.keys(mutationFields).length} mutations)`,
  );
  console.log(
    `  resolved cleanly : ${byStatus.ok}\n` +
      `  typed error      : ${byStatus.typedError}\n` +
      `  PROBLEMS         : ${byStatus.problems}`,
  );

  if (problems.length > 0) {
    console.error("\nProblems:");
    for (const problem of problems) {
      console.error(`  ✗ ${problem.kind} ${problem.field}: ${problem.detail}`);
    }
    process.exit(1);
  }
  console.log("\nNo untyped errors and no leaked internals across the whole surface.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
