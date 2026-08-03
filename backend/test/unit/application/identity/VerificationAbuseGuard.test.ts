import { describe, expect, test } from "bun:test";
import {
  VerificationAbuseGuard,
  type VerificationRateLimitConfig,
} from "../../../../src/application/identity/VerificationAbuseGuard";
import type {
  RateLimiter,
  RateLimitResult,
} from "../../../../src/domain/shared-kernel/ports/RateLimiter";

const config: VerificationRateLimitConfig = {
  resendSeconds: 60,
  requestIdentifier15m: 3,
  requestIdentifierDay: 10,
  requestIp15m: 5,
  requestIpDay: 30,
  requestSession15m: 5,
  requestGlobal15m: 1000,
  attemptChallenge15m: 5,
  attemptIdentifier15m: 15,
  attemptIdentifierDay: 100,
  attemptIp15m: 25,
  attemptIpDay: 100,
  attemptSession15m: 15,
  attemptGlobal15m: 5000,
};

class RecordingLimiter implements RateLimiter {
  readonly calls: Array<{ key: string; limit: number; windowSeconds: number }> = [];

  constructor(private readonly deniedSuffix: string | null = null) {}

  async check(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitResult> {
    this.calls.push({ key, limit, windowSeconds });
    return {
      allowed: !this.deniedSuffix || !key.includes(this.deniedSuffix),
      remaining: limit - 1,
      resetAt: new Date(0),
    };
  }
}

describe("VerificationAbuseGuard", () => {
  test("request limits include global, IP, session, cooldown, 15-minute, and daily layers", async () => {
    const limiter = new RecordingLimiter();
    const guard = new VerificationAbuseGuard(limiter, config, "test-secret");
    const allowed = await guard.allowRequest({
      purpose: "PASSWORD_RESET",
      normalizedIdentifier: "person@example.com",
      ipAddress: "203.0.113.7",
      sessionId: "opaque-session-token",
    });

    expect(allowed).toBe(true);
    expect(limiter.calls).toHaveLength(7);
    expect(limiter.calls.map((call) => call.windowSeconds).sort((a, b) => a - b)).toEqual([
      60,
      900,
      900,
      900,
      900,
      86400,
      86400,
    ]);
    const keys = limiter.calls.map((call) => call.key).join(" ");
    expect(keys).not.toContain("person@example.com");
    expect(keys).not.toContain("203.0.113.7");
    expect(keys).not.toContain("opaque-session-token");
  });

  test("attempt limits include challenge, identifier, IP, session, and global layers", async () => {
    const limiter = new RecordingLimiter("identifier15");
    const guard = new VerificationAbuseGuard(limiter, config, "test-secret");
    const allowed = await guard.allowAttempt({
      purpose: "EMAIL_VERIFICATION",
      challengeId: "00000000-0000-4000-8000-000000000001",
      normalizedIdentifier: "person@example.com",
      ipAddress: "203.0.113.7",
      sessionId: "opaque-session-token",
    });

    expect(allowed).toBe(false);
    expect(limiter.calls).toHaveLength(7);
    expect(limiter.calls.some((call) => call.key.includes(":challenge:"))).toBe(true);
    expect(limiter.calls.some((call) => call.key.includes(":identifier-day:"))).toBe(true);
    expect(limiter.calls.some((call) => call.key.includes(":ipday:"))).toBe(true);
  });
});
