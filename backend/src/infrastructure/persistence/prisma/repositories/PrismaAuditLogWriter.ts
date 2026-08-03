import type { AuditLogWriter } from "../../../../domain/audit/ports/AuditLogWriter";
import { AuditLogEntry } from "../../../../domain/audit/entities/AuditLogEntry";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";
import type { Prisma } from "../generated/client";

function mapEntry(row: {
  id: string;
  orgId: string | null;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  diff: Prisma.JsonValue;
  createdAt: Date;
}): AuditLogEntry {
  return AuditLogEntry.create({
    id: row.id,
    orgId: row.orgId,
    actorUserId: row.actorUserId,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    diff: (row.diff ?? {}) as Record<string, unknown>,
    createdAt: row.createdAt,
  });
}

export class PrismaAuditLogWriter implements AuditLogWriter {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  /**
   * Uses `createMany` rather than `create` deliberately.
   *
   * Prisma's `create` compiles to `INSERT ... RETURNING`, and Postgres evaluates the SELECT
   * policy against the returned row on top of the INSERT check. `audit_log_entries_select`
   * has no system-actor branch — correctly, since a worker must not be able to read the
   * whole audit log — so a system-actor append with a null actor would fail on the read-back
   * even though the write itself is authorized. `createMany` emits no RETURNING clause, so
   * the append succeeds without widening any read policy. The caller never needs the row.
   */
  async append(entry: AuditLogEntry, tx: Transaction): Promise<void> {
    const p = entry.toProps();
    await asPrismaTx(tx).auditLogEntry.createMany({
      data: [{
        id: p.id,
        orgId: p.orgId,
        actorUserId: p.actorUserId,
        action: p.action,
        entityType: p.entityType,
        entityId: p.entityId,
        diff: p.diff as Prisma.InputJsonValue,
        createdAt: p.createdAt,
      }],
    });
  }

  async listForOrg(
    orgId: string,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<AuditLogEntry>; nextCursor: string | null }> {
    const take = limit + 1;
    const rows = await this.db(tx).auditLogEntry.findMany({
      where: {
        orgId,
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take,
    });
    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map(mapEntry);
    const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;
    return { items, nextCursor };
  }

  async listPlatform(
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<AuditLogEntry>; nextCursor: string | null }> {
    const take = limit + 1;
    const rows = await this.db(tx).auditLogEntry.findMany({
      where: {
        orgId: null,
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take,
    });
    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map(mapEntry);
    const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;
    return { items, nextCursor };
  }
}
