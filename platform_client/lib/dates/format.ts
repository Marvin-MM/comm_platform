/**
 * Date and deadline formatting (§17.5).
 *
 * Every consequential deadline has to show an absolute date **and** its timezone **and** a
 * relative distance. A countdown alone is not enough: "closes in 2 days" cannot be written
 * down, cross-checked, or planned around, and it is wrong the moment the tab is left open.
 *
 * These are pure functions taking an explicit `now`, so a server render and a client render of
 * the same value agree. Anything reading the wall clock implicitly produces a hydration
 * mismatch on every relative label in the product.
 */

/** Rendered when a value is genuinely absent, so a missing deadline never reads as "now". */
export const NO_DATE = "—";

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Absolute date and time in a named timezone.
 *
 * `timeZone` defaults to the viewer's own zone rather than UTC, because a participant plans in
 * local time — but a challenge's own zone is passed in wherever the deadline belongs to the
 * challenge rather than to the reader.
 *
 * The zone is always rendered. "11:59 PM" without it is ambiguous by up to a day, and that
 * ambiguity lands exactly on submission deadlines.
 */
export function formatAbsolute(
  value: string | Date | null | undefined,
  options: { timeZone?: string; withTime?: boolean } = {},
): string {
  const date = toDate(value);
  if (!date) return NO_DATE;

  const { timeZone, withTime = true } = options;

  // Built from explicit component options rather than `dateStyle`/`timeStyle`.
  //
  // `Intl.DateTimeFormat` **throws** when `timeZoneName` is combined with either style
  // shorthand — so the shorthand form silently made the timezone unrenderable, which is the
  // one part of a deadline that cannot be left out (§17.5). A unit test caught this; nothing
  // in the type system does, because the conflict is a runtime rule.
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime
      ? {
          hour: "numeric" as const,
          minute: "2-digit" as const,
          // Short generic name ("EAT", "GMT+3") rather than the IANA identifier, which reads
          // as configuration rather than as a time.
          timeZoneName: "short" as const,
        }
      : {}),
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

const UNITS: ReadonlyArray<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 365 * 24 * 60 * 60 * 1000],
  ["month", 30 * 24 * 60 * 60 * 1000],
  ["week", 7 * 24 * 60 * 60 * 1000],
  ["day", 24 * 60 * 60 * 1000],
  ["hour", 60 * 60 * 1000],
  ["minute", 60 * 1000],
];

/**
 * Relative distance, e.g. "in 12 days" or "3 hours ago".
 *
 * `now` is a parameter rather than `Date.now()` so a server-rendered label and the first
 * client render produce the same string. Progressive enhancement to a live countdown is the
 * caller's job (see `CountdownTimer`), and it must only start after hydration.
 */
export function formatRelative(
  value: string | Date | null | undefined,
  now: Date = new Date(),
): string {
  const date = toDate(value);
  if (!date) return NO_DATE;

  const deltaMs = date.getTime() - now.getTime();
  const absMs = Math.abs(deltaMs);

  // Below a minute, a number is noise. "just now" is both truer and more readable.
  if (absMs < 60_000) return "just now";

  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  for (const [unit, ms] of UNITS) {
    if (absMs >= ms) {
      return formatter.format(Math.round(deltaMs / ms), unit);
    }
  }
  return "just now";
}

/**
 * The full §17.5 treatment: absolute, timezone, and remaining time in one line.
 *
 * Example: `Closes 18 August 2026 at 11:59 PM EAT · 12 days remaining`
 */
export function formatDeadline(
  value: string | Date | null | undefined,
  options: { timeZone?: string; now?: Date; prefix?: string } = {},
): string {
  const date = toDate(value);
  if (!date) return NO_DATE;

  const now = options.now ?? new Date();
  const absolute = formatAbsolute(date, { timeZone: options.timeZone });
  const prefix = options.prefix ?? "Closes";

  // Past deadlines say so plainly rather than counting up, which reads as a live timer for
  // something that has already ended.
  if (date.getTime() <= now.getTime()) {
    return `${prefix} ${absolute} · closed`;
  }
  return `${prefix} ${absolute} · ${formatRelative(date, now)}`;
}

/**
 * Whole days remaining, floored, for badges that need a bare number.
 *
 * Negative once the moment has passed, so callers can distinguish "today" from "overdue"
 * rather than clamping both to zero.
 */
export function daysUntil(
  value: string | Date | null | undefined,
  now: Date = new Date(),
): number | null {
  const date = toDate(value);
  if (!date) return null;
  return Math.floor((date.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
}

/** True when a deadline is close enough that the UI should escalate its treatment. */
export function isUrgent(
  value: string | Date | null | undefined,
  now: Date = new Date(),
  withinHours = 48,
): boolean {
  const date = toDate(value);
  if (!date) return false;
  const deltaMs = date.getTime() - now.getTime();
  return deltaMs > 0 && deltaMs <= withinHours * 60 * 60 * 1000;
}
