import type { Transaction } from "./UnitOfWork";

/** Which retention sweep ran, for metrics and logs. Bounded label set. */
export type RetentionSweep =
  | "verification_challenges"
  | "reset_grants"
  | "security_events"
  | "published_outbox"
  | "audit_entries"
  | "support_tickets"
  | "email_delivery_events";

/**
 * Data-retention operations (§20.3).
 *
 * Every method is bounded by an age in days and a batch size, and the implementation — not
 * the caller — owns the age predicate. `security_events`, `audit_log_entries` and
 * `outbox_events` are append-only for the application role, so these are the only way
 * retention can be applied at all, and they are deliberately incapable of expressing an
 * unbounded delete: a non-positive age is a no-op.
 */
export interface RetentionStore {
  purge(sweep: RetentionSweep, olderThanDays: number, batch: number): Promise<number>;
  /** Subjects whose deletion grace window has elapsed. */
  accountsDueForPseudonymization(batch: number): Promise<ReadonlyArray<string>>;
  /**
   * Scrubs identifying columns and drops credentials for one subject, leaving referencing
   * rows intact. Returns the tombstone address written in place of the real one.
   */
  pseudonymizeUser(userId: string, at: Date, tx: Transaction): Promise<string>;
}
