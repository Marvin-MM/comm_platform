import type Redis from "ioredis";
import type {
  RateLimiter,
  RateLimitResult,
} from "../../../domain/shared-kernel/ports/RateLimiter";
import type { Clock } from "../../../domain/shared-kernel/ports/Clock";
import { randomUUID } from "node:crypto";

const KEY_PREFIX = "rl:";

/**
 * Sliding-window rate limiter using Redis sorted sets.
 * Separate keys for IP and account should be composed by the caller.
 */
export class RedisRateLimiter implements RateLimiter {
  constructor(
    private readonly redis: Redis,
    private readonly clock: Clock,
  ) {}

  async check(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitResult> {
    const now = this.clock.now();
    const nowMs = now.getTime();
    const windowMs = windowSeconds * 1000;
    const windowStart = nowMs - windowMs;
    const redisKey = `${KEY_PREFIX}${key}`;
    const member = `${nowMs}:${randomUUID()}`;

    const pipeline = this.redis.pipeline();
    pipeline.zremrangebyscore(redisKey, 0, windowStart);
    pipeline.zadd(redisKey, nowMs, member);
    pipeline.zcard(redisKey);
    pipeline.pexpire(redisKey, windowMs);
    const results = await pipeline.exec();

    const count = Number(results?.[2]?.[1] ?? 0);
    const allowed = count <= limit;
    if (!allowed) {
      // Remove the member we just added so rejected requests don't consume the window permanently beyond limit counting
      await this.redis.zrem(redisKey, member);
    }

    return {
      allowed,
      remaining: Math.max(0, limit - (allowed ? count : count - 1)),
      resetAt: new Date(nowMs + windowMs),
    };
  }
}
