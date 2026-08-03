import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";

export interface SavedChallengeEntry {
  readonly id: string;
  readonly challengeId: string;
  readonly createdAt: Date;
}

/**
 * A user's explicit saves (§15.2).
 *
 * There is deliberately no way to read this by challenge or to count savers. Doing so would
 * tell an organizer which named people are watching them, which is a fact about those people
 * rather than about the challenge — and once such a read exists, an aggregate count is one
 * request away from being de-anonymised on a small challenge.
 */
export interface SavedChallengeRepository {
  listForUser(
    userId: string,
    options: { after?: string | null; first: number },
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<SavedChallengeEntry>; nextCursor: string | null }>;

  /** Idempotent: saving twice is a no-op, so a double-tap is not an error. */
  save(id: string, userId: string, challengeId: string, at: Date, tx?: Transaction): Promise<void>;

  /** Returns whether a row was removed, so the caller can distinguish a no-op from a change. */
  remove(userId: string, challengeId: string, tx?: Transaction): Promise<boolean>;

  /** Which of the given challenges this user has saved — one round trip for a list view. */
  savedChallengeIds(
    userId: string,
    challengeIds: ReadonlyArray<string>,
    tx?: Transaction,
  ): Promise<ReadonlySet<string>>;
}
