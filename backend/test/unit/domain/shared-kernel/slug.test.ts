import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  isReservedSlug,
  parseSlug,
  RESERVED_SLUGS,
  slugify,
} from "../../../../src/domain/shared-kernel/validation/slug";
import {
  introspectionEnabled,
  type IntrospectionPolicy,
} from "../../../../src/interfaces/graphql/protection/introspection";

describe("slugify", () => {
  test("normalises ordinary titles", () => {
    expect(slugify("Spring Hackathon 2026")).toBe("spring-hackathon-2026");
    expect(slugify("  Acme   Corp  ")).toBe("acme-corp");
  });

  test("lowercases, so case can never create two keys", () => {
    expect(slugify("ACME")).toBe("acme");
    expect(slugify("AcMe")).toBe("acme");
  });

  test("collapses runs of separators and trims the ends", () => {
    expect(slugify("--a///b__c--")).toBe("a-b-c");
    expect(slugify("!!!hello!!!")).toBe("hello");
  });

  test("strips accents rather than dropping the letter", () => {
    expect(slugify("Café Münster")).toBe("cafe-munster");
    expect(slugify("Łódź")).toBe("lodz");
  });

  test("transliterates letters with no decomposition", () => {
    expect(slugify("Æther Ørsted Straße")).toBe("aether-orsted-strasse");
  });

  test("drops scripts with no ASCII mapping instead of failing", () => {
    // A name in another script still yields something usable when mixed with ASCII.
    expect(slugify("Проект Alpha")).toBe("alpha");
    // With nothing mappable the result is empty, which `parseSlug` then rejects.
    expect(slugify("日本語")).toBe("");
  });

  test("never leaves a trailing hyphen after truncation", () => {
    const truncated = slugify(`${"a".repeat(63)} bravo`, 64);
    expect(truncated.endsWith("-")).toBe(false);
    expect(truncated.length).toBeLessThanOrEqual(64);
  });

  test("output always matches the stored shape constraint", () => {
    const shape = /^[a-z0-9]+(-[a-z0-9]+)*$/;
    for (const input of [
      "Hello World",
      "a--b",
      "  spaced  out  ",
      "Ünïcödé Tëst",
      "trailing---",
      "---leading",
      "MiXeD 123 CaSe",
    ]) {
      const result = slugify(input);
      if (result.length > 0) {
        // The database CHECK enforces exactly this; the parser must never produce a value
        // the database would reject.
        expect(result).toMatch(shape);
      }
    }
  });

  test("is idempotent", () => {
    for (const input of ["Spring Hackathon", "Café", "a--b", "ACME"]) {
      const once = slugify(input);
      expect(slugify(once)).toBe(once);
    }
  });
});

describe("parseSlug", () => {
  test("accepts a normal slug", () => {
    const result = parseSlug("Spring Hackathon");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe("spring-hackathon");
  });

  test("rejects reserved words after normalisation, not before", () => {
    // Checking the raw input would let every trivial variant through.
    for (const input of ["admin", "Admin", "ADMIN", "  admin  ", "Ad-min"]) {
      const result = parseSlug(input);
      const normalised = slugify(input);
      if (RESERVED_SLUGS.has(normalised)) {
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.error.details?.code).toBe("SLUG_RESERVED");
      }
    }
  });

  test("rejects a slug that normalises to nothing usable", () => {
    for (const input of ["", "   ", "!!!", "日本語", "a"]) {
      const result = parseSlug(input);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.details?.code).toBe("SLUG_TOO_SHORT");
    }
  });

  test("rejects an entirely numeric slug", () => {
    // Ambiguous with an id in a URL path.
    const result = parseSlug("2026");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.details?.code).toBe("SLUG_NUMERIC");
  });

  test("honours a caller's length bound", () => {
    const result = parseSlug("x".repeat(200), { maxLength: 80 });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.length).toBeLessThanOrEqual(80);
  });

  test("names the subject in the error", () => {
    const result = parseSlug("admin", { subject: "organization slug" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toContain("organization slug");
  });

  test("a reserved word combined with other text is allowed", () => {
    // `admin` is reserved; `admin-tools` does not shadow a platform route.
    const result = parseSlug("Admin Tools");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe("admin-tools");
  });
});

describe("reserved slug list", () => {
  test("covers the paths this API actually serves", () => {
    for (const path of ["graphql", "health", "metrics", "webhooks", "auth", "api"]) {
      expect(isReservedSlug(path)).toBe(true);
    }
  });

  test("matching is case-insensitive and whitespace-tolerant", () => {
    expect(isReservedSlug("ADMIN")).toBe(true);
    expect(isReservedSlug("  admin ")).toBe(true);
  });

  test("the application list and the database list agree", () => {
    // The database holds its own copy so a bypassed application path cannot claim a
    // reserved word. Drift between the two would make one of them a lie.
    const migration = readFileSync(
      "prisma/migrations/20260730040000_slug_constraints/migration.sql",
      "utf8",
    );
    const block = migration.slice(
      migration.indexOf("INSERT INTO public.reserved_slugs"),
      migration.indexOf("ON CONFLICT (slug) DO NOTHING"),
    );
    const inDatabase = new Set(
      [...block.matchAll(/\('([a-z0-9_]+)'\)/g)].map((m) => m[1]!),
    );

    const missingFromDatabase = [...RESERVED_SLUGS].filter((s) => !inDatabase.has(s));
    const missingFromApplication = [...inDatabase].filter((s) => !RESERVED_SLUGS.has(s));
    expect(missingFromDatabase).toEqual([]);
    expect(missingFromApplication).toEqual([]);
  });

  test("every reserved entry is itself a valid slug shape", () => {
    // An entry the parser could never produce would be unreachable and therefore useless.
    for (const slug of RESERVED_SLUGS) {
      expect(slug).toMatch(/^[a-z0-9_]+$/);
    }
  });
});

describe("introspection policy (§11)", () => {
  const cases: ReadonlyArray<[IntrospectionPolicy, string, boolean]> = [
    ["auto", "development", true],
    ["auto", "test", true],
    // A public deployment should not advertise its full schema by default.
    ["auto", "production", false],
    ["on", "production", true],
    ["off", "development", false],
    ["off", "production", false],
  ];

  for (const [policy, nodeEnv, expected] of cases) {
    test(`${policy} in ${nodeEnv} → ${expected ? "enabled" : "disabled"}`, () => {
      expect(introspectionEnabled(policy, nodeEnv)).toBe(expected);
    });
  }
});
