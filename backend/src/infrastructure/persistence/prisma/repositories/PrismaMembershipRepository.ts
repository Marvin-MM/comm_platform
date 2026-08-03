import type { MembershipRepository } from "../../../../domain/organization/ports/MembershipRepository";
import {
  OrgMembership,
  type OrgRole,
  type OrgMembershipStatus,
} from "../../../../domain/organization/entities/OrgMembership";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

function mapMembership(row: {
  id: string;
  orgId: string;
  userId: string;
  role: string;
  status: string;
  joinedAt: Date | null;
  leftAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}): OrgMembership {
  return OrgMembership.create({
    id: row.id,
    orgId: row.orgId,
    userId: row.userId,
    role: row.role as OrgRole,
    status: row.status as OrgMembershipStatus,
    joinedAt: row.joinedAt,
    leftAt: row.leftAt,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export class PrismaMembershipRepository implements MembershipRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async findByOrgAndUser(
    orgId: string,
    userId: string,
    tx?: Transaction,
  ): Promise<OrgMembership | null> {
    const row = await this.db(tx).orgMembership.findUnique({
      where: { orgId_userId: { orgId, userId } },
    });
    return row ? mapMembership(row) : null;
  }

  async findActiveByUser(
    userId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<OrgMembership>> {
    const rows = await this.db(tx).orgMembership.findMany({
      where: { userId, status: "ACTIVE" },
      orderBy: { createdAt: "asc" },
    });
    return rows.map(mapMembership);
  }

  async listByOrg(
    orgId: string,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<OrgMembership>; nextCursor: string | null }> {
    const take = limit + 1;
    const rows = await this.db(tx).orgMembership.findMany({
      where: {
        orgId,
        status: "ACTIVE",
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take,
    });
    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map(mapMembership);
    const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;
    return { items, nextCursor };
  }

  async save(membership: OrgMembership, tx?: Transaction): Promise<void> {
    const p = membership.toProps();
    await this.db(tx).orgMembership.upsert({
      where: { orgId_userId: { orgId: p.orgId, userId: p.userId } },
      create: {
        id: p.id,
        orgId: p.orgId,
        userId: p.userId,
        role: p.role,
        status: p.status,
        joinedAt: p.joinedAt,
        leftAt: p.leftAt,
        version: p.version,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      },
      update: {
        role: p.role,
        status: p.status,
        joinedAt: p.joinedAt,
        leftAt: p.leftAt,
        version: p.version,
        updatedAt: p.updatedAt,
      },
    });
  }

  async countActiveOwners(orgId: string, tx?: Transaction): Promise<number> {
    return this.db(tx).orgMembership.count({
      where: { orgId, role: "OWNER", status: "ACTIVE" },
    });
  }

  async countActiveByRole(
    orgId: string,
    role: OrgRole,
    tx?: Transaction,
  ): Promise<number> {
    return this.db(tx).orgMembership.count({
      where: { orgId, role, status: "ACTIVE" },
    });
  }
}
