import { err, ok, type Result } from "../result/Result";
import { ValidationError } from "../errors/DomainError";

/**
 * Public URL slugs (§21).
 *
 * One implementation, because two diverging copies of `slugify` previously governed
 * organization and challenge slugs and could drift apart in exactly the way that produces a
 * URL a user cannot reach.
 *
 * ## Character policy
 *
 * ASCII lowercase letters, digits and single hyphens only. Deliberately *not* Unicode:
 * a slug is a URL path segment and an identifier, and permitting Unicode would admit
 * homograph pairs — Cyrillic `а` beside Latin `a` — that render identically while being
 * distinct keys. Non-ASCII input is transliterated where an obvious mapping exists and
 * otherwise dropped, so a name in another script still produces a usable slug rather than
 * being rejected outright.
 */

const MAX_LENGTH = 64;
const MIN_LENGTH = 2;

/**
 * Slugs that must never be claimed by tenant content.
 *
 * Two categories: paths this service already serves or plausibly will, and words whose
 * appearance in a public URL would imply the platform itself is speaking. Anything reachable
 * at `/<slug>` in a frontend router belongs here.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  // Served or reserved by this API.
  "graphql",
  "health",
  "metrics",
  "webhooks",
  "auth",
  "oauth",
  "api",
  "_next",
  "static",
  "assets",
  "public",
  // Frontend routes that would collide with a tenant page.
  "about",
  "account",
  "admin",
  "administrator",
  "billing",
  "blog",
  "challenges",
  "contact",
  "dashboard",
  "docs",
  "explore",
  "help",
  "home",
  "invitations",
  "judge",
  "judging",
  "legal",
  "login",
  "logout",
  "me",
  "new",
  "notifications",
  "onboarding",
  "organizations",
  "orgs",
  "password",
  "policy",
  "pricing",
  "privacy",
  "profile",
  "register",
  "reset",
  "results",
  "search",
  "security",
  "settings",
  "signin",
  "signup",
  "support",
  "team",
  "teams",
  "terms",
  "user",
  "users",
  "verify",
  // Words that would let content impersonate the platform.
  "official",
  "root",
  "staff",
  "system",
  "superadmin",
]);

/** Obvious transliterations, so a non-ASCII name still yields a usable slug. */
const TRANSLITERATIONS: Readonly<Record<string, string>> = {
  æ: "ae",
  ø: "o",
  å: "a",
  ß: "ss",
  đ: "d",
  ł: "l",
  ħ: "h",
  ı: "i",
  œ: "oe",
  þ: "th",
  ð: "d",
};

/**
 * Normalises arbitrary text into slug form.
 *
 * Always produces a syntactically valid slug or an empty string; it never throws. Use
 * `parseSlug` when the result must be validated.
 */
export function slugify(raw: string, maxLength: number = MAX_LENGTH): string {
  const transliterated = [...raw.trim().toLowerCase()]
    .map((char) => TRANSLITERATIONS[char] ?? char)
    .join("");

  return (
    transliterated
      // Decompose accents so `é` becomes `e` rather than being dropped.
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, maxLength)
      // Slicing can leave a trailing hyphen behind.
      .replace(/-+$/g, "")
  );
}

export interface SlugOptions {
  readonly maxLength?: number;
  /** What the slug names, used in the error message. */
  readonly subject?: string;
}

/**
 * Normalises and validates, rejecting reserved words and anything too short.
 *
 * Validation happens *after* normalisation, so `Admin`, `ADMIN` and ` admin ` are all
 * rejected — checking the raw input would let trivial variants through.
 */
export function parseSlug(
  raw: string,
  options?: SlugOptions,
): Result<string, ValidationError> {
  const subject = options?.subject ?? "slug";
  const slug = slugify(raw, options?.maxLength ?? MAX_LENGTH);

  if (slug.length < MIN_LENGTH) {
    return err(
      new ValidationError(
        `Invalid ${subject}: must contain at least ${MIN_LENGTH} letters or digits`,
        { code: "SLUG_TOO_SHORT" },
      ),
    );
  }
  if (isReservedSlug(slug)) {
    return err(
      new ValidationError(`That ${subject} is reserved`, { code: "SLUG_RESERVED" }),
    );
  }
  // A purely numeric slug is ambiguous with an id in a URL path.
  if (/^\d+$/.test(slug)) {
    return err(
      new ValidationError(`Invalid ${subject}: must not be entirely numeric`, {
        code: "SLUG_NUMERIC",
      }),
    );
  }
  return ok(slug);
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug.trim().toLowerCase());
}
