import type Redis from "ioredis";
import { createHash, randomBytes } from "node:crypto";
import { Session } from "../../../domain/identity/entities/Session";
import type {
  CreateSessionInput,
  SessionStore,
  SessionSummary,
} from "../../../domain/identity/ports/SessionStore";
import type { IdGenerator } from "../../../domain/shared-kernel/ports/IdGenerator";

const SESSION_PREFIX = "sess:";
const USER_SESSIONS_PREFIX = "user_sess:";

interface SessionRecord {
  /** Digest of the opaque client token (never store raw token) */
  tokenDigest: string;
  userId: string;
  lastUsedOrgId: string | null;
  createdAt: string;
  absoluteExpiresAt: string;
  slidingExpiresAt: string;
  lastSeenAt: string;
  userAgent: string | null;
  ipAddress: string | null;
}

/**
 * Opaque sessions: client cookie holds ≥256-bit random token; Redis keys by SHA-256 digest.
 */
export class RedisSessionStore implements SessionStore {
  constructor(
    private readonly redis: Redis,
    _idGenerator: IdGenerator,
  ) {
    void _idGenerator;
  }

  async create(input: CreateSessionInput, now: Date): Promise<Session> {
    const rawToken = randomBytes(32).toString("base64url");
    const tokenDigest = digestToken(rawToken);
    const session = Session.create({
      id: rawToken,
      userId: input.userId,
      lastUsedOrgId: input.lastUsedOrgId,
      createdAt: now,
      absoluteExpiresAt: new Date(now.getTime() + input.absoluteTtlSeconds * 1000),
      slidingExpiresAt: new Date(now.getTime() + input.slidingTtlSeconds * 1000),
      lastSeenAt: now,
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
    });
    await this.persist(session, tokenDigest, input.absoluteTtlSeconds);
    await this.redis.sadd(`${USER_SESSIONS_PREFIX}${input.userId}`, tokenDigest);
    return session;
  }

  async get(sessionId: string): Promise<Session | null> {
    const tokenDigest = digestToken(sessionId);
    const raw = await this.redis.get(`${SESSION_PREFIX}${tokenDigest}`);
    if (!raw) {
      return null;
    }
    const record = JSON.parse(raw) as SessionRecord;
    return Session.create({
      id: sessionId,
      userId: record.userId,
      lastUsedOrgId: record.lastUsedOrgId ?? null,
      createdAt: new Date(record.createdAt),
      absoluteExpiresAt: new Date(record.absoluteExpiresAt),
      slidingExpiresAt: new Date(record.slidingExpiresAt),
      lastSeenAt: new Date(record.lastSeenAt),
      userAgent: record.userAgent,
      ipAddress: record.ipAddress,
    });
  }

  async save(session: Session): Promise<void> {
    const ttlSeconds = Math.max(
      1,
      Math.ceil((session.absoluteExpiresAt.getTime() - Date.now()) / 1000),
    );
    await this.persist(session, digestToken(session.id), ttlSeconds);
  }

  async revoke(sessionId: string): Promise<void> {
    const existing = await this.get(sessionId);
    const tokenDigest = digestToken(sessionId);
    await this.redis.del(`${SESSION_PREFIX}${tokenDigest}`);
    if (existing) {
      await this.redis.srem(
        `${USER_SESSIONS_PREFIX}${existing.userId}`,
        tokenDigest,
      );
    }
  }

  async revokeAllForUser(userId: string): Promise<void> {
    const key = `${USER_SESSIONS_PREFIX}${userId}`;
    const digests = await this.redis.smembers(key);
    if (digests.length > 0) {
      const pipeline = this.redis.pipeline();
      for (const d of digests) {
        pipeline.del(`${SESSION_PREFIX}${d}`);
      }
      pipeline.del(key);
      await pipeline.exec();
    }
  }

  referenceFor(sessionId: string): string {
    return digestToken(sessionId);
  }

  /**
   * Records expire by TTL without touching the per-user index, so the index accumulates
   * dead digests. Read the records, return the live ones, and prune the rest.
   */
  async listForUser(userId: string): Promise<ReadonlyArray<SessionSummary>> {
    const indexKey = `${USER_SESSIONS_PREFIX}${userId}`;
    const digests = await this.redis.smembers(indexKey);
    if (digests.length === 0) {
      return [];
    }
    const raws = await this.redis.mget(
      ...digests.map((d) => `${SESSION_PREFIX}${d}`),
    );

    const summaries: SessionSummary[] = [];
    const stale: string[] = [];
    for (let i = 0; i < digests.length; i += 1) {
      const digest = digests[i]!;
      const raw = raws[i];
      if (!raw) {
        stale.push(digest);
        continue;
      }
      const record = JSON.parse(raw) as SessionRecord;
      // Defensive: an index entry pointing at another user's record is corruption, not a
      // session of this user. Never surface it.
      if (record.userId !== userId) {
        stale.push(digest);
        continue;
      }
      summaries.push({
        reference: digest,
        userId: record.userId,
        lastUsedOrgId: record.lastUsedOrgId ?? null,
        createdAt: new Date(record.createdAt),
        lastSeenAt: new Date(record.lastSeenAt),
        absoluteExpiresAt: new Date(record.absoluteExpiresAt),
        slidingExpiresAt: new Date(record.slidingExpiresAt),
        userAgent: record.userAgent,
        ipAddress: record.ipAddress,
      });
    }
    if (stale.length > 0) {
      await this.redis.srem(indexKey, ...stale);
    }

    summaries.sort((a, b) => b.lastSeenAt.getTime() - a.lastSeenAt.getTime());
    return summaries;
  }

  async revokeByReference(userId: string, reference: string): Promise<boolean> {
    // Only accept a well-formed digest so a hostile reference cannot address other keys.
    if (!/^[0-9a-f]{64}$/.test(reference)) {
      return false;
    }
    const raw = await this.redis.get(`${SESSION_PREFIX}${reference}`);
    if (!raw) {
      // Drop a dangling index entry, but report "not found" either way.
      await this.redis.srem(`${USER_SESSIONS_PREFIX}${userId}`, reference);
      return false;
    }
    const record = JSON.parse(raw) as SessionRecord;
    if (record.userId !== userId) {
      return false;
    }
    await this.redis.del(`${SESSION_PREFIX}${reference}`);
    await this.redis.srem(`${USER_SESSIONS_PREFIX}${userId}`, reference);
    return true;
  }

  async touchAndSave(
    session: Session,
    now: Date,
    slidingTtlSeconds: number,
  ): Promise<Session> {
    const absoluteMs = session.absoluteExpiresAt.getTime();
    const slidingMs = Math.min(
      absoluteMs,
      now.getTime() + slidingTtlSeconds * 1000,
    );
    const updated = Session.create({
      ...session.toProps(),
      lastSeenAt: now,
      slidingExpiresAt: new Date(slidingMs),
    });
    await this.save(updated);
    return updated;
  }

  private async persist(
    session: Session,
    tokenDigest: string,
    ttlSeconds: number,
  ): Promise<void> {
    const record: SessionRecord = {
      tokenDigest,
      userId: session.userId,
      lastUsedOrgId: session.lastUsedOrgId,
      createdAt: session.createdAt.toISOString(),
      absoluteExpiresAt: session.absoluteExpiresAt.toISOString(),
      slidingExpiresAt: session.slidingExpiresAt.toISOString(),
      lastSeenAt: session.lastSeenAt.toISOString(),
      userAgent: session.userAgent,
      ipAddress: session.ipAddress,
    };
    await this.redis.set(
      `${SESSION_PREFIX}${tokenDigest}`,
      JSON.stringify(record),
      "EX",
      ttlSeconds,
    );
  }
}

function digestToken(raw: string): string {
  return createHash("sha256").update(raw, "utf8").digest("hex");
}
