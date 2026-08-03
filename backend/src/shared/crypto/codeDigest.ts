import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

/**
 * Six-digit online codes (000000–999999) stored as versioned HMAC digests.
 * Never log the raw code. Never use Math.random.
 */

/**
 * `EMAIL_CHANGE` is deliberately distinct from `EMAIL_VERIFICATION`: the digest binds the
 * purpose, so a change code can never be replayed against the initial-verification flow
 * (which would mark the *current* address verified instead of promoting the pending one).
 */
export type VerificationPurpose =
  | "EMAIL_VERIFICATION"
  | "PASSWORD_RESET"
  | "EMAIL_CHANGE";

export function generateSixDigitCode(): string {
  // Uniform over 1_000_000 values; preserve leading zeros.
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function digestVerificationCode(input: {
  secret: string;
  keyVersion: number;
  challengeId: string;
  purpose: VerificationPurpose;
  normalizedEmail: string;
  userId: string | null;
  code: string;
}): string {
  const h = createHmac("sha256", input.secret);
  h.update("v1");
  h.update("\0");
  h.update(String(input.keyVersion));
  h.update("\0");
  h.update(input.challengeId);
  h.update("\0");
  h.update(input.purpose);
  h.update("\0");
  h.update(input.normalizedEmail);
  h.update("\0");
  h.update(input.userId ?? "");
  h.update("\0");
  h.update(input.code);
  return h.digest("hex");
}

export function codesEqualTimingSafe(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) {
    // Compare against self to keep roughly constant work on length mismatch
    timingSafeEqual(ba, ba);
    return false;
  }
  return timingSafeEqual(ba, bb);
}

export function digestMatches(params: {
  secret: string;
  keyVersion: number;
  challengeId: string;
  purpose: VerificationPurpose;
  normalizedEmail: string;
  userId: string | null;
  code: string;
  expectedDigest: string;
}): boolean {
  const actual = digestVerificationCode({
    secret: params.secret,
    keyVersion: params.keyVersion,
    challengeId: params.challengeId,
    purpose: params.purpose,
    normalizedEmail: params.normalizedEmail,
    userId: params.userId,
    code: params.code,
  });
  return codesEqualTimingSafe(actual, params.expectedDigest);
}
