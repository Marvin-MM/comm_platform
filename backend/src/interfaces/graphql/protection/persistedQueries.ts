import { createHash } from "node:crypto";

/**
 * Allow-list of SHA-256 (hex) hashes of query documents for anonymous public browse.
 * When PERSISTED_QUERIES_ENFORCED=true, unauthenticated requests must match.
 *
 * Compute: sha256Hex(normalizeQuery(query)).
 * Register frontend public browse documents here as part of deploy.
 */
export const ANONYMOUS_PERSISTED_QUERY_HASHES = new Set<string>([
  // Seed: `{_health}` after normalize
  // Frontend should add publicChallengeBySlug / leaderboard browse hashes at deploy time.
]);

/** Collapse whitespace so minor formatting diffs do not break hashes. */
export function normalizeQuery(query: string): string {
  return query.replace(/\s+/g, " ").trim();
}

export function hashQueryDocument(query: string): string {
  return createHash("sha256").update(normalizeQuery(query), "utf8").digest("hex");
}

export function isPersistedQueryAllowed(
  queryHash: string,
  options: { enforced: boolean; isAuthenticated: boolean },
): boolean {
  if (!options.enforced || options.isAuthenticated) {
    return true;
  }
  if (ANONYMOUS_PERSISTED_QUERY_HASHES.size === 0) {
    // Fail closed when enforcement is on but allow-list is empty (misconfiguration).
    return false;
  }
  return ANONYMOUS_PERSISTED_QUERY_HASHES.has(queryHash.toLowerCase());
}

export function assertAnonymousPersistedQuery(
  query: string | undefined | null,
  options: { enforced: boolean; isAuthenticated: boolean },
): void {
  if (!options.enforced || options.isAuthenticated) return;
  if (!query || typeof query !== "string") {
    throw Object.assign(new Error("Persisted query required for anonymous access"), {
      extensions: { code: "PERSISTED_QUERY_REQUIRED" },
    });
  }
  const hash = hashQueryDocument(query);
  if (!isPersistedQueryAllowed(hash, options)) {
    throw Object.assign(
      new Error("Anonymous query is not on the persisted allow-list"),
      {
        extensions: {
          code: "PERSISTED_QUERY_NOT_FOUND",
          queryHash: hash,
        },
      },
    );
  }
}
