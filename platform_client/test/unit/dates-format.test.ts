import { describe, expect, it } from "vitest";
import {
  daysUntil,
  formatAbsolute,
  formatDeadline,
  formatRelative,
  isUrgent,
  NO_DATE,
} from "@/lib/dates/format";

const NOW = new Date("2026-08-01T12:00:00Z");

/**
 * §17.5 requires an absolute date, its timezone, and a relative distance on every consequential
 * deadline. These pin the behaviours that are easy to regress into a bare countdown — which
 * cannot be written down, cross-checked or planned around, and is wrong the moment a tab is
 * left open.
 */
describe("date formatting", () => {
  it("renders a timezone alongside the time", () => {
    // "11:59 PM" without a zone is ambiguous by up to a day, and that ambiguity lands exactly
    // on submission deadlines.
    const formatted = formatAbsolute("2026-08-18T20:59:00Z", { timeZone: "UTC" });
    expect(formatted).toMatch(/UTC|GMT/);
  });

  it("renders the same string for the same inputs regardless of when it is called", () => {
    // `now` is a parameter precisely so a server render and the first client render agree.
    // A function reading the wall clock produces a hydration mismatch on every relative label.
    expect(formatRelative("2026-08-13T12:00:00Z", NOW)).toBe(
      formatRelative("2026-08-13T12:00:00Z", NOW),
    );
  });

  it("distinguishes past from future", () => {
    expect(formatRelative("2026-08-13T12:00:00Z", NOW)).toMatch(/in /);
    expect(formatRelative("2026-07-20T12:00:00Z", NOW)).toMatch(/ago/);
  });

  it("collapses sub-minute differences instead of rendering noise", () => {
    expect(formatRelative("2026-08-01T12:00:30Z", NOW)).toBe("just now");
  });

  it("says a passed deadline is closed rather than counting up", () => {
    // A live-looking timer on something that already ended is worse than no timer.
    expect(formatDeadline("2026-07-01T12:00:00Z", { now: NOW })).toMatch(/closed$/);
  });

  it("combines absolute and relative on a future deadline", () => {
    const line = formatDeadline("2026-08-18T20:59:00Z", {
      now: NOW,
      timeZone: "UTC",
    });
    expect(line).toMatch(/^Closes /);
    // The timezone is the part that must never be missing (§17.5) — omitting it makes a
    // deadline ambiguous by up to a day.
    expect(line).toMatch(/UTC|GMT/);
    // `Intl.RelativeTimeFormat` picks the largest sensible unit, so this is "in 2 weeks"
    // rather than "in 17 days". Asserting the unit would pin a locale detail, not behaviour.
    expect(line).toMatch(/· in \d+ (day|week|month)s?/);
  });

  it("returns a placeholder rather than treating absence as now", () => {
    for (const value of [null, undefined, ""]) {
      expect(formatAbsolute(value)).toBe(NO_DATE);
      expect(formatRelative(value)).toBe(NO_DATE);
      expect(formatDeadline(value)).toBe(NO_DATE);
    }
  });

  it("survives an unparseable value without throwing", () => {
    expect(formatAbsolute("not-a-date")).toBe(NO_DATE);
    expect(daysUntil("not-a-date")).toBeNull();
  });

  it("reports negative days for an overdue date so callers can tell it apart from today", () => {
    expect(daysUntil("2026-07-30T12:00:00Z", NOW)).toBeLessThan(0);
    expect(daysUntil("2026-08-01T18:00:00Z", NOW)).toBe(0);
  });

  it("treats only future dates inside the window as urgent", () => {
    expect(isUrgent("2026-08-02T12:00:00Z", NOW)).toBe(true);
    expect(isUrgent("2026-08-10T12:00:00Z", NOW)).toBe(false);
    // Already passed: not urgent, it is over.
    expect(isUrgent("2026-07-31T12:00:00Z", NOW)).toBe(false);
    expect(isUrgent(null, NOW)).toBe(false);
  });
});
