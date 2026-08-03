import type { Session } from "../entities/Session";

export interface CreateSessionInput {
  readonly userId: string;
  readonly lastUsedOrgId: string | null;
  readonly userAgent: string | null;
  readonly ipAddress: string | null;
  readonly slidingTtlSeconds: number;
  readonly absoluteTtlSeconds: number;
}

/**
 * A session as seen by its owner for device management (§9.1).
 *
 * `reference` is the stored one-way digest of the opaque token, never the token itself —
 * `Session.id` *is* the raw cookie value, so it must never appear in a listing. The digest
 * is a safe public handle: it cannot be replayed as a credential, and revocation by
 * reference still re-checks ownership.
 */
export interface SessionSummary {
  readonly reference: string;
  readonly userId: string;
  readonly lastUsedOrgId: string | null;
  readonly createdAt: Date;
  readonly lastSeenAt: Date;
  readonly absoluteExpiresAt: Date;
  readonly slidingExpiresAt: Date;
  readonly userAgent: string | null;
  readonly ipAddress: string | null;
}

export interface SessionStore {
  create(input: CreateSessionInput, now: Date): Promise<Session>;
  get(sessionId: string): Promise<Session | null>;
  save(session: Session): Promise<void>;
  revoke(sessionId: string): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
  touchAndSave(
    session: Session,
    now: Date,
    slidingTtlSeconds: number,
  ): Promise<Session>;

  /** Live sessions for a user, pruning index entries whose records have expired. */
  listForUser(userId: string): Promise<ReadonlyArray<SessionSummary>>;
  /**
   * Revokes one session by its public reference. Returns false when the reference is
   * unknown or belongs to another user, so callers cannot probe other accounts.
   */
  revokeByReference(userId: string, reference: string): Promise<boolean>;
  /** The public reference for a raw token, so a listing can mark the current session. */
  referenceFor(sessionId: string): string;
}
