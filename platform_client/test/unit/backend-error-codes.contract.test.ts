import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { MAPPED_ERROR_CODES } from "@/lib/backend/errors";

/**
 * Drift guard between the backend's emitted error codes and this client's mapper (§13).
 *
 * The previous mapper keyed on the backend's *internal* `DomainError["code"]` values rather
 * than what `publicErrorCode()` actually puts on the wire. `VALIDATION_FAILED` and
 * `RATE_LIMITED` therefore matched nothing, and every form validation failure and every rate
 * limit rendered as "Something went wrong… try again" — with a retry affordance, which is the
 * opposite of correct for a rate limit.
 *
 * Nothing about that failed loudly: the mapper has a fallback, so an unmapped code produces a
 * plausible-looking generic error rather than an exception. That is exactly why this reads the
 * backend source instead of trusting a hand-kept list.
 */

const BACKEND_SRC = join(import.meta.dirname, "../../../backend/src");

/** Codes the backend can put in `extensions.code`, scraped from its own source. */
function backendEmittedCodes(): Set<string> {
  const codes = new Set<string>();

  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(path);
        continue;
      }
      if (!entry.name.endsWith(".ts")) continue;
      const text = readFileSync(path, "utf8");

      // `code: "SOMETHING"` — the shape used both by `new GraphQLError(..., { extensions })`
      // and by the `details: { code }` product codes that `mapDomainError` promotes to
      // `extensions.code`.
      for (const match of text.matchAll(/\bcode:\s*"([A-Z][A-Z0-9_]{2,})"/g)) {
        if (match[1]) codes.add(match[1]);
      }
    }
  };

  walk(BACKEND_SRC);
  return codes;
}

/**
 * Codes that appear in the backend source but are never an `extensions.code`.
 *
 * Two kinds. Internal `DomainError` codes are *renamed* on the way out, so mapping them here
 * would be mapping something no client ever sees. Issue codes populate the
 * `PublishReadinessIssue.code` / `ResultPreparationIssue.code` **payload arrays** — they are
 * data inside a successful response, rendered next to the step they belong to, not errors.
 */
const NEVER_AN_ERROR_CODE = new Set([
  // Renamed by publicErrorCode() before leaving the server.
  "VALIDATION",
  "RATE_LIMIT",
  "PRECONDITION",
  "INVARIANT",
  // Publish-readiness issues (§21.2) — payload, not envelope.
  "TITLE_REQUIRED",
  "DESCRIPTION_REQUIRED",
  "TIMEZONE_REQUIRED",
  "SCHEDULE_INCOMPLETE",
  "INVALID_START_DEADLINE",
  "INVALID_DEADLINE_ENDS",
  "REGISTRATION_WINDOW_REQUIRED",
  "INVALID_REGISTRATION_WINDOW",
  "REGISTRATION_SUBMISSION_OVERLAP",
  "REGISTRATION_FORM_REQUIRED",
  "REGISTRATION_TERMS_REQUIRED",
  "TEAM_FORMATION_WINDOW_INCOMPLETE",
  "INVALID_TEAM_FORMATION_WINDOW",
  "ROUND_REQUIRED",
  "ROUND_SUBMISSION_WINDOW",
  "ROUND_OVERLAP",
  "MAX_TEAM_SIZE",
  // Result-preparation issues (§26.2) — payload, not envelope.
  "RUBRIC_EMPTY",
  "ASSIGNMENT_INCOMPLETE",
  "SCORECARD_INCOMPLETE",
  "NO_FINALIZED_SCORECARDS",
  "INSUFFICIENT_JUDGES",
  // Deadline-change preview warnings (§21.3) — payload, not envelope.
  "DEADLINE_IN_PAST",
  "DEADLINE_MOVED_EARLIER",
  "FINALIZED_SUBMISSIONS_EXIST",
  "DEADLINE_AFTER_CHALLENGE_END",
  "JUDGING_ALREADY_UNDER_WAY",
]);

describe("backend error-code coverage", () => {
  it("finds the backend source", () => {
    // Without this the sweep below would vacuously pass if the sibling checkout moved.
    const codes = backendEmittedCodes();
    expect(codes.size).toBeGreaterThan(40);
    expect(codes.has("PASSWORD_COMPROMISED")).toBe(true);
  });

  it("maps every code the backend can send", () => {
    const unmapped = [...backendEmittedCodes()]
      .filter((code) => !NEVER_AN_ERROR_CODE.has(code))
      .filter((code) => !MAPPED_ERROR_CODES.has(code))
      .sort();

    // A new backend code lands here as a named failure rather than as a silent
    // "Something went wrong" in production.
    expect(unmapped).toEqual([]);
  });

  it("does not map codes the backend renames before sending", () => {
    // Mapping `VALIDATION` would look correct and never match, which is the bug this whole
    // file exists to prevent recurring.
    for (const internalOnly of ["VALIDATION", "RATE_LIMIT", "PRECONDITION", "INVARIANT"]) {
      expect({ code: internalOnly, mapped: MAPPED_ERROR_CODES.has(internalOnly) }).toEqual({
        code: internalOnly,
        mapped: false,
      });
    }
  });

  it("does not map a code that no longer exists anywhere in the backend", () => {
    // `ACTIVE_ORG_REQUIRED` was mapped for a long time and is not emitted anywhere.
    expect(MAPPED_ERROR_CODES.has("ACTIVE_ORG_REQUIRED")).toBe(false);
    expect(MAPPED_ERROR_CODES.has("INTERNAL_SERVER_ERROR")).toBe(false);
  });
});
