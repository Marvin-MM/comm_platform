import type {
  RetentionStore,
  RetentionSweep,
} from "../../../../domain/shared-kernel/ports/RetentionStore";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

/**
 * Maps each sweep to its `app_security` purge capability.
 *
 * These are SECURITY DEFINER functions that hardcode their own age predicate, ordering, and
 * `FOR UPDATE SKIP LOCKED` batching. That indirection is what lets the runtime role apply
 * retention to append-only tables (`security_events`, `audit_log_entries`, `outbox_events`)
 * without ever gaining a general DELETE privilege on them.
 */
const PURGE_FUNCTION: Readonly<Record<RetentionSweep, string>> = {
  verification_challenges: "purge_terminal_verification_challenges",
  reset_grants: "purge_settled_reset_grants",
  security_events: "purge_aged_security_events",
  published_outbox: "purge_published_outbox_events",
  audit_entries: "purge_aged_audit_entries",
  support_tickets: "purge_closed_support_tickets",
  email_delivery_events: "purge_aged_email_delivery_events",
};

export class PrismaRetentionStore implements RetentionStore {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async purge(
    sweep: RetentionSweep,
    olderThanDays: number,
    batch: number,
  ): Promise<number> {
    if (olderThanDays <= 0 || batch <= 0) {
      // A disabled sweep must not reach the database at all.
      return 0;
    }
    // The function name comes from the closed map above, never from a caller.
    const fn = PURGE_FUNCTION[sweep];
    const rows = await this.prisma.$queryRawUnsafe<Array<{ removed: number }>>(
      `SELECT app_security.${fn}($1::int, $2::int) AS removed`,
      olderThanDays,
      batch,
    );
    return Number(rows[0]?.removed ?? 0);
  }

  async accountsDueForPseudonymization(
    batch: number,
  ): Promise<ReadonlyArray<string>> {
    if (batch <= 0) return [];
    const rows = await this.prisma.$queryRaw<Array<{ user_id: string }>>`
      SELECT user_id FROM app_security.accounts_due_for_pseudonymization(${batch}::int)
    `;
    return rows.map((row) => row.user_id);
  }

  async pseudonymizeUser(
    userId: string,
    at: Date,
    tx: Transaction,
  ): Promise<string> {
    // Runs in the caller's transaction so the audit entry and security event recording the
    // scrub commit atomically with the scrub itself.
    const rows = await this.db(tx).$queryRaw<Array<{ tombstone: string }>>`
      SELECT app_security.pseudonymize_user(${userId}::uuid, ${at}) AS tombstone
    `;
    const tombstone = rows[0]?.tombstone;
    if (!tombstone) {
      throw new Error(`Pseudonymization returned no tombstone for ${userId}`);
    }
    return tombstone;
  }
}
