import type { Transaction } from "./UnitOfWork";
import type { DomainError } from "../errors/DomainError";
import type { Result } from "../result/Result";

/**
 * Durable org/challenge resource quotas (race-safe under the same UoW transaction).
 * Sliding IP/account rate limits stay on RateLimiter (Redis).
 */
export type QuotaResource =
  | "challenges_per_org"
  | "teams_per_challenge"
  | "active_media_intents_per_user"
  | "announcements_per_org_day";

export interface QuotaCheckInput {
  readonly resource: QuotaResource;
  readonly orgId?: string | null;
  readonly challengeId?: string | null;
  readonly userId?: string | null;
  /** Units requested (default 1). */
  readonly units?: number;
}

export interface QuotaEnforcer {
  /**
   * Asserts creating `units` more of the resource is within limit.
   * Implementations must serialize concurrent checks (advisory lock / FOR UPDATE).
   */
  assertWithinLimit(
    input: QuotaCheckInput,
    tx?: Transaction,
  ): Promise<Result<void, DomainError>>;
}
