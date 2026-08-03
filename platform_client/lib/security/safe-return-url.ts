/**
 * Only same-origin relative paths are allowed as post-auth return URLs.
 */
export function safeReturnPath(
  candidate: string | null | undefined,
  fallback = "/app",
): string {
  if (!candidate) return fallback;
  if (!candidate.startsWith("/")) return fallback;
  if (candidate.startsWith("//")) return fallback;
  if (candidate.includes("\\")) return fallback;
  if (candidate.includes("://")) return fallback;
  return candidate;
}
