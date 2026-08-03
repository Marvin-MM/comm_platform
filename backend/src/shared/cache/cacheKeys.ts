import { createHash } from "node:crypto";

/**
 * Canonical cache key namespaces (§19).
 *
 * Scope separation is *structural*, not conventional: every key is built by a function in
 * this module, and each namespace root encodes its audience. A `public:` key can only be
 * produced by a `public*` builder, so a private row cannot end up under a public key by
 * a careless string concatenation at a call site.
 *
 *   public:...            anonymous-visible catalog data only
 *   org:<orgId>:...       one tenant's data
 *   user:<userId>:...     one user's data
 *
 * Cache entries are never a security boundary. Every read they front is independently
 * authorized by RLS; the cache only avoids repeating work that already returned a
 * viewer-independent public projection.
 */

const PUBLIC_ROOT = "public";

/** Prefix roots for bulk invalidation. Kept coarse on purpose — see `invalidation`. */
export const cachePrefixes = {
  allPublicOrganizations: `${PUBLIC_ROOT}:orgs:`,
  allPublicChallenges: `${PUBLIC_ROOT}:challenges:`,
} as const;

export type CachePrefix = (typeof cachePrefixes)[keyof typeof cachePrefixes];

/**
 * Stable digest of a query shape.
 *
 * Keys are derived from a canonicalised representation so that `{a:1,b:2}` and `{b:2,a:1}`
 * share an entry, and so an unbounded free-text search term cannot blow up key length.
 * Truncated to 32 hex chars: collision risk is negligible for a cache, and a collision would
 * only serve one public projection in place of another.
 */
function shapeDigest(shape: Readonly<Record<string, unknown>>): string {
  return createHash("sha256").update(canonicalize(shape)).digest("hex").slice(0, 32);
}

function canonicalize(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (Array.isArray(value)) {
    // Arrays stay order-sensitive; callers that treat a list as a set sort before hashing.
    return `[${value.map(canonicalize).join(",")}]`;
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      // Both absent and explicitly-null filters mean "unfiltered", so they must collapse to
      // the same key. Dropping only `undefined` would give `{orgId: null}` and
      // `{orgId: undefined}` separate entries for an identical query.
      .filter(([, v]) => v !== undefined && v !== null)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${k}:${canonicalize(v)}`).join(",")}}`;
  }
  return String(value);
}

export const cacheKeys = {
  publicOrganizationList(shape: Readonly<Record<string, unknown>>): string {
    return `${cachePrefixes.allPublicOrganizations}list:${shapeDigest(shape)}`;
  },
  publicOrganizationBySlug(slug: string): string {
    return `${cachePrefixes.allPublicOrganizations}slug:${slug.toLowerCase()}`;
  },
  publicOrganizationById(id: string): string {
    return `${cachePrefixes.allPublicOrganizations}id:${id}`;
  },
  publicChallengeList(shape: Readonly<Record<string, unknown>>): string {
    return `${cachePrefixes.allPublicChallenges}list:${shapeDigest(shape)}`;
  },
  publicChallengeBySlug(orgSlug: string, challengeSlug: string): string {
    return (
      `${cachePrefixes.allPublicChallenges}slug:` +
      `${orgSlug.toLowerCase()}/${challengeSlug.toLowerCase()}`
    );
  },
} as const;

/**
 * Which prefixes an event must drop.
 *
 * Over-invalidation is safe — it costs a cache miss — while under-invalidation serves stale
 * public data, so these sets are deliberately coarse. Organization changes clear the
 * challenge namespace too: `publicChallenges` only surfaces challenges whose organization is
 * active and public, so suspending or closing an organization must remove its challenges
 * from every cached listing.
 */
export const cacheInvalidation = {
  organizationChanged(): ReadonlyArray<string> {
    return [cachePrefixes.allPublicOrganizations, cachePrefixes.allPublicChallenges];
  },
  challengeChanged(): ReadonlyArray<string> {
    return [cachePrefixes.allPublicChallenges];
  },
} as const;

/** True when a key belongs to the anonymous-visible namespace. Used by tests and guards. */
export function isPublicCacheKey(key: string): boolean {
  return key.startsWith(`${PUBLIC_ROOT}:`);
}
