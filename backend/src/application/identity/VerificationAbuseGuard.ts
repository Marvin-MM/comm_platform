import { createHmac } from "node:crypto";
import type { RateLimiter } from "../../domain/shared-kernel/ports/RateLimiter";
import type { VerificationPurpose } from "../../domain/identity/entities/VerificationChallenge";

/**
 * Each purpose gets its own Redis namespace so budgets never bleed across flows — a user
 * changing their email must not consume their own password-reset allowance.
 */
const KEY_NAMESPACE: Record<VerificationPurpose, { request: string; attempt: string }> = {
  EMAIL_VERIFICATION: { request: "verify_req", attempt: "verify_attempt" },
  PASSWORD_RESET: { request: "reset_req", attempt: "reset_attempt" },
  EMAIL_CHANGE: { request: "email_change_req", attempt: "email_change_attempt" },
};

export interface VerificationRateLimitConfig {
  readonly resendSeconds: number;
  readonly requestIdentifier15m: number;
  readonly requestIdentifierDay: number;
  readonly requestIp15m: number;
  readonly requestIpDay: number;
  readonly requestSession15m: number;
  readonly requestGlobal15m: number;
  readonly attemptChallenge15m: number;
  readonly attemptIdentifier15m: number;
  readonly attemptIdentifierDay: number;
  readonly attemptIp15m: number;
  readonly attemptIpDay: number;
  readonly attemptSession15m: number;
  readonly attemptGlobal15m: number;
}

export class VerificationAbuseGuard {
  constructor(
    private readonly limiter: RateLimiter,
    private readonly config: VerificationRateLimitConfig,
    private readonly keySecret: string,
  ) {}

  async allowRequest(input: {
    purpose: VerificationPurpose;
    normalizedIdentifier: string | null;
    ipAddress: string | null;
    sessionId: string | null;
  }): Promise<boolean> {
    const prefix = KEY_NAMESPACE[input.purpose].request;
    const checks = [
      this.limiter.check(
        `${prefix}:global`,
        this.config.requestGlobal15m,
        15 * 60,
      ),
      this.limiter.check(
        `${prefix}:ip15:${this.opaque(input.ipAddress ?? "unknown")}`,
        this.config.requestIp15m,
        15 * 60,
      ),
      this.limiter.check(
        `${prefix}:ipday:${this.opaque(input.ipAddress ?? "unknown")}`,
        this.config.requestIpDay,
        24 * 60 * 60,
      ),
    ];
    if (input.sessionId) {
      checks.push(
        this.limiter.check(
          `${prefix}:session:${this.opaque(input.sessionId)}`,
          this.config.requestSession15m,
          15 * 60,
        ),
      );
    }
    if (input.normalizedIdentifier) {
      const identifier = this.opaque(input.normalizedIdentifier);
      checks.push(
        this.limiter.check(
          `${prefix}:identifier-cooldown:${identifier}`,
          1,
          this.config.resendSeconds,
        ),
        this.limiter.check(
          `${prefix}:identifier15:${identifier}`,
          this.config.requestIdentifier15m,
          15 * 60,
        ),
        this.limiter.check(
          `${prefix}:identifier-day:${identifier}`,
          this.config.requestIdentifierDay,
          24 * 60 * 60,
        ),
      );
    }

    const results = await Promise.all(checks);
    return results.every((result) => result.allowed);
  }

  async allowAttempt(input: {
    purpose: VerificationPurpose;
    challengeId: string;
    normalizedIdentifier: string | null;
    ipAddress: string | null;
    sessionId: string | null;
  }): Promise<boolean> {
    const prefix = KEY_NAMESPACE[input.purpose].attempt;
    const checks = [
      this.limiter.check(
        `${prefix}:global`,
        this.config.attemptGlobal15m,
        15 * 60,
      ),
      this.limiter.check(
        `${prefix}:challenge:${this.opaque(input.challengeId)}`,
        this.config.attemptChallenge15m,
        15 * 60,
      ),
      this.limiter.check(
        `${prefix}:ip15:${this.opaque(input.ipAddress ?? "unknown")}`,
        this.config.attemptIp15m,
        15 * 60,
      ),
      this.limiter.check(
        `${prefix}:ipday:${this.opaque(input.ipAddress ?? "unknown")}`,
        this.config.attemptIpDay,
        24 * 60 * 60,
      ),
    ];
    if (input.sessionId) {
      checks.push(
        this.limiter.check(
          `${prefix}:session:${this.opaque(input.sessionId)}`,
          this.config.attemptSession15m,
          15 * 60,
        ),
      );
    }
    if (input.normalizedIdentifier) {
      const identifier = this.opaque(input.normalizedIdentifier);
      checks.push(
        this.limiter.check(
          `${prefix}:identifier15:${identifier}`,
          this.config.attemptIdentifier15m,
          15 * 60,
        ),
        this.limiter.check(
          `${prefix}:identifier-day:${identifier}`,
          this.config.attemptIdentifierDay,
          24 * 60 * 60,
        ),
      );
    }

    const results = await Promise.all(checks);
    return results.every((result) => result.allowed);
  }

  private opaque(value: string): string {
    return createHmac("sha256", this.keySecret).update(value).digest("hex");
  }
}
