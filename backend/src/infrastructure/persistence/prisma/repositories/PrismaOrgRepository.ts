import type {
  CursorPage,
  OrgListFilter,
  OrgRepository,
} from "../../../../domain/organization/ports/OrgRepository";
import { Org, type OrgStatus } from "../../../../domain/organization/entities/Org";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

function mapOrg(row: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  status: string;
  visibility: string;
  createdByUserId: string;
  activationReason: string | null;
  suspendedAt: Date | null;
  suspensionReason: string | null;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): Org {
  return Org.create({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    logoUrl: row.logoUrl,
    status: row.status as OrgStatus,
    visibility: row.visibility as "PUBLIC" | "PRIVATE",
    createdByUserId: row.createdByUserId,
    activationReason: row.activationReason,
    suspendedAt: row.suspendedAt,
    suspensionReason: row.suspensionReason,
    closedAt: row.closedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export class PrismaOrgRepository implements OrgRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async findById(id: string, tx?: Transaction): Promise<Org | null> {
    const row = await this.db(tx).organization.findUnique({ where: { id } });
    return row ? mapOrg(row) : null;
  }

  async findManyByIds(
    ids: ReadonlyArray<string>,
    tx?: Transaction,
  ): Promise<ReadonlyArray<Org>> {
    if (ids.length === 0) return [];
    const rows = await this.db(tx).organization.findMany({
      where: { id: { in: [...new Set(ids)] } },
    });
    return rows.map(mapOrg);
  }

  async findBySlug(slug: string, tx?: Transaction): Promise<Org | null> {
    const row = await this.db(tx).organization.findUnique({ where: { slug } });
    return row ? mapOrg(row) : null;
  }

  async save(org: Org, tx?: Transaction): Promise<void> {
    const p = org.toProps();
    await this.db(tx).organization.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        name: p.name,
        slug: p.slug,
        description: p.description,
        logoUrl: p.logoUrl,
        status: p.status,
        visibility: p.visibility,
        createdByUserId: p.createdByUserId,
        activationReason: p.activationReason,
        // Written from the entity, not recomputed from `updatedAt`. Deriving it here meant
        // that saving a closed organization for any reason — a logo change, a description
        // edit — moved its closure timestamp to the moment of that unrelated save.
        closedAt: p.closedAt ?? (p.status === "CLOSED" ? p.updatedAt : null),
        suspendedAt: p.suspendedAt,
        suspensionReason: p.suspensionReason,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      },
      update: {
        name: p.name,
        slug: p.slug,
        description: p.description,
        logoUrl: p.logoUrl,
        status: p.status,
        visibility: p.visibility,
        activationReason: p.activationReason,
        closedAt: p.closedAt ?? (p.status === "CLOSED" ? p.updatedAt : null),
        suspendedAt: p.suspendedAt,
        suspensionReason: p.suspensionReason,
        updatedAt: p.updatedAt,
      },
    });
  }

  async updateStatusIf(
    id: string,
    expectedStatuses: ReadonlyArray<OrgStatus>,
    next: OrgStatus,
    reason: string | null,
    updatedAt: Date,
    tx?: Transaction,
  ): Promise<boolean> {
    const result = await this.db(tx).organization.updateMany({
      where: {
        id,
        status: { in: [...expectedStatuses] },
      },
      data: {
        status: next,
        activationReason: reason,
        // The CHECK constraint `organizations_closed_at_consistent` ties this column to the
        // status, so it must move in the same statement.
        closedAt: next === "CLOSED" ? updatedAt : null,
        // Stamped on the way into SUSPENDED and then left alone (§28.2). Reinstating must not
        // erase the record, or the audit view loses the only evidence it happened — and
        // `activationReason` cannot stand in, because the reinstatement overwrites it.
        ...(next === "SUSPENDED"
          ? { suspendedAt: updatedAt, suspensionReason: reason }
          : {}),
        updatedAt,
      },
    });
    return result.count === 1;
  }

  async revokeAccessOnClosure(
    orgId: string,
    at: Date,
    tx: Transaction,
  ): Promise<number> {
    const memberships = await this.db(tx).orgMembership.updateMany({
      where: { orgId, status: { in: ["INVITED", "ACTIVE"] } },
      data: { status: "REMOVED", leftAt: at, updatedAt: at },
    });

    // Unredeemed invitations into a retired workspace must not stay redeemable.
    await this.db(tx).invitationCode.updateMany({
      where: { orgId, revokedAt: null },
      data: { revokedAt: at },
    });
    await this.db(tx).directInvitation.updateMany({
      where: { orgId, revokedAt: null, acceptedAt: null },
      data: { revokedAt: at },
    });

    // Unattached media for a retired workspace has no owner left to claim it. Rather than
    // inventing an org-scoped cleanup event — the media pipeline is deliberately per-asset,
    // with a `publicId` payload contract — expire the open intents so the scheduler's
    // existing `expireMediaIntents` sweep emits one correctly-shaped cleanup per asset on
    // its next tick. Bounded work here, reuse of a proven path there.
    await this.db(tx).mediaUploadIntent.updateMany({
      where: {
        orgId,
        status: { in: ["CREATED", "UPLOADED", "VERIFIED"] },
        expiresAt: { gt: at },
      },
      data: { expiresAt: at, updatedAt: at },
    });

    return memberships.count;
  }

  async listPublic(filter: OrgListFilter, tx?: Transaction): Promise<CursorPage<Org>> {
    const take = filter.limit + 1;
    const rows = await this.db(tx).organization.findMany({
      where: {
        visibility: filter.visibility ?? "PUBLIC",
        status: filter.status ?? "ACTIVE",
        ...(filter.search
          ? {
              OR: [
                { name: { contains: filter.search, mode: "insensitive" } },
                { slug: { contains: filter.search, mode: "insensitive" } },
              ],
            }
          : {}),
        ...(filter.cursor ? { id: { lt: filter.cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take,
    });
    const hasMore = rows.length > filter.limit;
    const items = (hasMore ? rows.slice(0, filter.limit) : rows).map(mapOrg);
    const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;
    return { items, nextCursor };
  }

  async listByStatus(
    status: OrgStatus,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<CursorPage<Org>> {
    const take = limit + 1;
    const rows = await this.db(tx).organization.findMany({
      where: {
        status,
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take,
    });
    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map(mapOrg);
    const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;
    return { items, nextCursor };
  }
}
