import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Verifies a Svix-format webhook signature, which is what Resend uses.
 *
 * Implemented directly rather than pulling in the `svix` package: the scheme is a single
 * HMAC, and doing it here keeps the timing-safe comparison and the replay window under this
 * repository's control rather than a transitive dependency's.
 *
 * Scheme: `HMAC-SHA256(secret, "<svix-id>.<svix-timestamp>.<raw body>")`, base64-encoded and
 * compared against one or more space-separated `v1,<signature>` entries.
 */

export type SvixVerificationFailure =
  | "missing_headers"
  | "malformed_secret"
  | "timestamp_out_of_tolerance"
  | "malformed_timestamp"
  | "signature_mismatch";

export interface SvixVerificationResult {
  readonly valid: boolean;
  readonly reason?: SvixVerificationFailure;
  /** The `svix-id`, which the caller uses as the idempotency key. */
  readonly messageId?: string;
}

export interface SvixHeaders {
  readonly id: string | null;
  readonly timestamp: string | null;
  readonly signature: string | null;
}

/** Default replay window, matching Svix's own recommendation. */
const DEFAULT_TOLERANCE_SECONDS = 5 * 60;

export function verifySvixSignature(input: {
  readonly secret: string;
  readonly headers: SvixHeaders;
  readonly rawBody: string;
  readonly now?: Date;
  readonly toleranceSeconds?: number;
}): SvixVerificationResult {
  const { id, timestamp, signature } = input.headers;
  if (!id || !timestamp || !signature) {
    return { valid: false, reason: "missing_headers" };
  }

  const key = decodeSecret(input.secret);
  if (!key) {
    return { valid: false, reason: "malformed_secret" };
  }

  const sentAtSeconds = Number.parseInt(timestamp, 10);
  if (!Number.isFinite(sentAtSeconds)) {
    return { valid: false, reason: "malformed_timestamp" };
  }
  const nowSeconds = Math.floor((input.now ?? new Date()).getTime() / 1000);
  const tolerance = input.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS;
  // Replay protection: a captured request stops being usable once it ages out. The window is
  // symmetric so modest clock skew in either direction is tolerated.
  if (Math.abs(nowSeconds - sentAtSeconds) > tolerance) {
    return { valid: false, reason: "timestamp_out_of_tolerance" };
  }

  const expected = createHmac("sha256", key)
    .update(`${id}.${timestamp}.${input.rawBody}`)
    .digest();

  // The header may carry several versioned signatures during a secret rotation; any match is
  // sufficient. Every candidate is compared in constant time.
  let matched = false;
  for (const entry of signature.split(" ")) {
    const [version, value] = entry.split(",");
    if (version !== "v1" || !value) continue;
    if (constantTimeEquals(expected, Buffer.from(value, "base64"))) {
      matched = true;
    }
  }

  return matched
    ? { valid: true, messageId: id }
    : { valid: false, reason: "signature_mismatch" };
}

/** Svix secrets are `whsec_<base64>`; the prefix is not part of the key material. */
function decodeSecret(secret: string): Buffer | null {
  const trimmed = secret.trim();
  if (trimmed.length === 0) return null;
  const material = trimmed.startsWith("whsec_") ? trimmed.slice(6) : trimmed;
  try {
    const decoded = Buffer.from(material, "base64");
    return decoded.length > 0 ? decoded : null;
  } catch {
    return null;
  }
}

function constantTimeEquals(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length) {
    // Compare against itself so a length mismatch costs the same as a value mismatch.
    timingSafeEqual(a, a);
    return false;
  }
  return timingSafeEqual(a, b);
}

/** Signs a payload the way Svix would. Used by tests and by local webhook simulation. */
export function signSvixPayload(input: {
  readonly secret: string;
  readonly messageId: string;
  readonly timestampSeconds: number;
  readonly rawBody: string;
}): string {
  const key = decodeSecret(input.secret);
  if (!key) throw new Error("Malformed Svix secret");
  const signature = createHmac("sha256", key)
    .update(`${input.messageId}.${input.timestampSeconds}.${input.rawBody}`)
    .digest("base64");
  return `v1,${signature}`;
}
