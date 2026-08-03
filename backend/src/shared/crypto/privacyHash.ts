import { createHash } from "node:crypto";

/** One-way hash for security_events (never store raw IP / UA). */
export function privacyHash(value: string | null | undefined, pepper: string): string | null {
  if (!value || value.trim().length === 0) return null;
  return createHash("sha256").update(`${pepper}:${value.trim()}`).digest("hex").slice(0, 64);
}
