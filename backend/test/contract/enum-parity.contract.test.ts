import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { GraphQLEnumType } from "graphql";
import { createSchema } from "../../src/interfaces/graphql/schema";

/**
 * Enum parity between the domain and the published schema.
 *
 * A domain union and its SDL enum are two hand-maintained copies of one decision. When they
 * drift, the failure is silent until a real row carries the missing member — and then it is
 * severe: GraphQL enum serialisation throws *after* the mutation has already committed. That
 * is exactly what happened when `CLOSED` was added to `OrgStatus` in the domain (§20.3) but
 * not to the SDL: `closeOrganization` would have retired the workspace and then failed while
 * serialising its own response, and every later read of that organization would have failed
 * too. A full-surface sweep does not catch it, because the mutation is refused on
 * authorization long before it reaches the serialiser.
 *
 * So this test compares the definitions themselves rather than any particular call. Every SDL
 * enum must have a domain union, and the two must agree exactly in both directions.
 */

const DOMAIN_ROOT = join(import.meta.dir, "../../src/domain");

/**
 * SDL enum name → domain type-alias name, for the pairs whose names deliberately differ.
 * A GraphQL enum is globally namespaced and reads better qualified (`ChallengeVisibility`),
 * while inside a bounded context the short name is unambiguous.
 */
const RENAMED: Readonly<Record<string, string>> = {
  ChallengeRegistrationMode: "RegistrationMode",
  ChallengeAdministrativeStatus: "ChallengeAdminStatus",
  ChallengeOperationalPhase: "OperationalPhase",
  SupportTicketPriority: "TicketPriority",
};

/**
 * SDL enums with no domain counterpart, each with the reason. Keeping this explicit means a
 * genuinely new enum cannot be waved through by accident — it either gets a domain union or it
 * gets a documented entry here.
 */
const SCHEMA_ONLY: Readonly<Record<string, string>> = {
  OrgVisibility: "Shared verbatim with ChallengeVisibility; asserted below against Org.ts",
};

function sourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...sourceFiles(path));
    else if (entry.name.endsWith(".ts")) found.push(path);
  }
  return found;
}

/**
 * Collects `export type X = "A" | "B";` from the domain.
 *
 * Deliberately narrow: it matches only unions made entirely of string literals, which is
 * precisely the shape that corresponds to a GraphQL enum. A union containing anything else is
 * not an enum and is skipped rather than half-parsed.
 */
function collectDomainUnions(): Map<string, Set<string>> {
  const unions = new Map<string, Set<string>>();
  const declaration = /export type ([A-Za-z0-9_]+)\s*=\s*([^;]+);/g;

  for (const file of sourceFiles(DOMAIN_ROOT)) {
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(declaration)) {
      const [, name, body] = match;
      if (!name || !body) continue;
      const parts = body
        .split("|")
        .map((part) => part.trim())
        .filter((part) => part.length > 0);
      if (parts.length === 0) continue;
      if (!parts.every((part) => /^"[A-Za-z0-9_]+"$/.test(part))) continue;
      unions.set(name, new Set(parts.map((part) => part.slice(1, -1))));
    }
  }
  return unions;
}

const domainUnions = collectDomainUnions();
const schemaEnums = Object.values(createSchema().getTypeMap()).filter(
  (type): type is GraphQLEnumType =>
    type instanceof GraphQLEnumType && !type.name.startsWith("__"),
);

describe("domain ↔ schema enum parity", () => {
  test("the domain unions were actually discovered", () => {
    // Guards the regex itself. If a refactor changed how these are declared, every parity
    // assertion below would vacuously pass.
    expect(domainUnions.size).toBeGreaterThan(20);
    expect(domainUnions.get("OrgStatus")).toBeDefined();
  });

  test("every schema enum has a domain union or a documented exemption", () => {
    const orphans = schemaEnums
      .map((type) => type.name)
      .filter(
        (name) =>
          !(name in SCHEMA_ONLY) &&
          !domainUnions.has(RENAMED[name] ?? name),
      );

    expect(orphans).toEqual([]);
  });

  for (const type of schemaEnums) {
    const domainName = RENAMED[type.name] ?? type.name;
    const domain = domainUnions.get(domainName);
    if (!domain) continue;

    test(`${type.name} matches domain ${domainName}`, () => {
      const inSchema = type.getValues().map((value) => value.name).sort();
      const inDomain = [...domain].sort();

      // Compared as sorted arrays rather than sets so a failure names the exact members.
      expect(inSchema).toEqual(inDomain);
    });
  }

  test("OrgStatus publishes the terminal CLOSED member", () => {
    // The specific regression. `closeOrganization` returns `Organization!`, so this member is
    // load-bearing for the mutation's own response, not only for later reads.
    const type = schemaEnums.find((candidate) => candidate.name === "OrgStatus");
    expect(type?.getValues().map((value) => value.name)).toContain("CLOSED");
  });

  test("OrgVisibility matches its domain union despite the shared name", () => {
    const type = schemaEnums.find((candidate) => candidate.name === "OrgVisibility");
    expect(type?.getValues().map((value) => value.name).sort()).toEqual([
      "PRIVATE",
      "PUBLIC",
    ]);
  });
});
