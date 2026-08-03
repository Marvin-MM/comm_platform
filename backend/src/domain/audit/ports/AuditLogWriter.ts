import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { AuditLogEntry } from "../entities/AuditLogEntry";

/**
 * Append-only audit writer. Must be called inside the same transaction as the
 * state change it records so rollbacks never leave partial audit rows.
 */
export interface AuditLogWriter {
  append(entry: AuditLogEntry, tx: Transaction): Promise<void>;
  listForOrg(
    orgId: string,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<AuditLogEntry>; nextCursor: string | null }>;
  listPlatform(
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<AuditLogEntry>; nextCursor: string | null }>;
}
