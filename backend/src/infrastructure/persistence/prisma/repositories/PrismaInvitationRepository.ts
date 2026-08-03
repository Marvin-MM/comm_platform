import type { InvitationRepository } from "../../../../domain/invitation/ports/InvitationRepository";
import {
  InvitationCode,
  type InviteRole,
} from "../../../../domain/invitation/entities/InvitationCode";
import { DirectInvitation } from "../../../../domain/invitation/entities/DirectInvitation";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

function mapCode(row: {
  id: string;
  orgId: string;
  codeHash: string;
  codePrefix: string;
  role: string;
  maxUses: number;
  usesCount: number;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}): InvitationCode {
  return InvitationCode.create({
    id: row.id,
    orgId: row.orgId,
    codeHash: row.codeHash,
    codePrefix: row.codePrefix,
    role: row.role as InviteRole,
    maxUses: row.maxUses,
    usesCount: row.usesCount,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    createdById: row.createdById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

function mapDirect(row: {
  id: string;
  orgId: string;
  email: string;
  role: string;
  tokenHash: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
  createdById: string;
  createdAt: Date;
}): DirectInvitation {
  return DirectInvitation.create({
    id: row.id,
    orgId: row.orgId,
    email: row.email,
    role: row.role as InviteRole,
    tokenHash: row.tokenHash,
    expiresAt: row.expiresAt,
    acceptedAt: row.acceptedAt,
    revokedAt: row.revokedAt,
    createdById: row.createdById,
    createdAt: row.createdAt,
  });
}

export class PrismaInvitationRepository implements InvitationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async saveCode(code: InvitationCode, tx?: Transaction): Promise<void> {
    const p = code.toProps();
    await this.db(tx).invitationCode.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        orgId: p.orgId,
        codeHash: p.codeHash,
        codePrefix: p.codePrefix,
        role: p.role,
        maxUses: p.maxUses,
        usesCount: p.usesCount,
        expiresAt: p.expiresAt,
        revokedAt: p.revokedAt,
        createdById: p.createdById,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      },
      update: {
        revokedAt: p.revokedAt,
        usesCount: p.usesCount,
        updatedAt: p.updatedAt,
      },
    });
  }

  async findCodeById(
    orgId: string,
    id: string,
    tx?: Transaction,
  ): Promise<InvitationCode | null> {
    const row = await this.db(tx).invitationCode.findFirst({ where: { id, orgId } });
    return row ? mapCode(row) : null;
  }

  async findCodeByHash(
    codeHash: string,
    tx?: Transaction,
  ): Promise<InvitationCode | null> {
    // SECURITY DEFINER function — redeem path has no org context yet
    const rows = await this.db(tx).$queryRaw<
      Array<{
        id: string;
        org_id: string;
        code_hash: string;
        code_prefix: string;
        role: string;
        max_uses: number;
        uses_count: number;
        expires_at: Date | null;
        revoked_at: Date | null;
        created_by_id: string;
        created_at: Date;
        updated_at: Date;
      }>
    >`SELECT * FROM invitation_code_by_hash(${codeHash})`;
    const row = rows[0];
    if (!row) return null;
    return mapCode({
      id: row.id,
      orgId: row.org_id,
      codeHash: row.code_hash,
      codePrefix: row.code_prefix,
      role: row.role,
      maxUses: row.max_uses,
      usesCount: row.uses_count,
      expiresAt: row.expires_at,
      revokedAt: row.revoked_at,
      createdById: row.created_by_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  async listCodes(
    orgId: string,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<InvitationCode>; nextCursor: string | null }> {
    const take = limit + 1;
    const rows = await this.db(tx).invitationCode.findMany({
      where: {
        orgId,
        revokedAt: null,
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take,
    });
    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map(mapCode);
    return {
      items,
      nextCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null,
    };
  }

  async redeemCode(
    input: {
      codeHash: string;
      userId: string;
      membershipId: string;
      now: Date;
    },
    tx: Transaction,
  ) {
    const rows = await asPrismaTx(tx).$queryRaw<
      Array<{
        result_org_id: string;
        result_membership_id: string;
        result_role: string;
        result_already_member: boolean;
      }>
    >`
      SELECT *
      FROM app_security.redeem_invitation_code(
        ${input.codeHash},
        ${input.userId}::uuid,
        ${input.membershipId}::uuid,
        ${input.now}
      )
    `;
    const row = rows[0];
    return row
      ? {
          orgId: row.result_org_id,
          membershipId: row.result_membership_id,
          role: row.result_role as InviteRole,
          alreadyMember: row.result_already_member,
        }
      : null;
  }

  async saveDirect(invite: DirectInvitation, tx?: Transaction): Promise<void> {
    const p = invite.toProps();
    await this.db(tx).directInvitation.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        orgId: p.orgId,
        email: p.email,
        role: p.role,
        tokenHash: p.tokenHash,
        expiresAt: p.expiresAt,
        acceptedAt: p.acceptedAt,
        revokedAt: p.revokedAt,
        createdById: p.createdById,
        createdAt: p.createdAt,
      },
      update: {
        acceptedAt: p.acceptedAt,
        revokedAt: p.revokedAt,
      },
    });
  }

  async findDirectByTokenHash(
    tokenHash: string,
    tx?: Transaction,
  ): Promise<DirectInvitation | null> {
    const rows = await this.db(tx).$queryRaw<
      Array<{
        id: string;
        org_id: string;
        email: string;
        role: string;
        token_hash: string;
        expires_at: Date;
        accepted_at: Date | null;
        revoked_at: Date | null;
        created_by_id: string;
        created_at: Date;
      }>
    >`SELECT * FROM direct_invitation_by_token_hash(${tokenHash})`;
    const row = rows[0];
    if (!row) return null;
    return mapDirect({
      id: row.id,
      orgId: row.org_id,
      email: row.email,
      role: row.role,
      tokenHash: row.token_hash,
      expiresAt: row.expires_at,
      acceptedAt: row.accepted_at,
      revokedAt: row.revoked_at,
      createdById: row.created_by_id,
      createdAt: row.created_at,
    });
  }

  async tryAcceptDirectByTokenHash(
    tokenHash: string,
    userId: string,
    membershipId: string,
    now: Date,
    tx: Transaction,
  ) {
    const rows = await asPrismaTx(tx).$queryRaw<
      Array<{
        invite_id: string;
        invite_org_id: string;
        invite_email: string;
        invite_role: string;
        invite_token_hash: string;
        invite_expires_at: Date;
        invite_accepted_at: Date | null;
        invite_revoked_at: Date | null;
        invite_created_by_id: string;
        invite_created_at: Date;
        membership_id: string;
        already_member: boolean;
      }>
    >`
      SELECT *
      FROM app_security.accept_direct_invitation(
        ${tokenHash},
        ${userId}::uuid,
        ${membershipId}::uuid,
        ${now}
      )
    `;
    const row = rows[0];
    if (!row) return null;
    return {
      invite: mapDirect({
        id: row.invite_id,
        orgId: row.invite_org_id,
        email: row.invite_email,
        role: row.invite_role,
        tokenHash: row.invite_token_hash,
        expiresAt: row.invite_expires_at,
        acceptedAt: row.invite_accepted_at,
        revokedAt: row.invite_revoked_at,
        createdById: row.invite_created_by_id,
        createdAt: row.invite_created_at,
      }),
      membershipId: row.membership_id,
      alreadyMember: row.already_member,
    };
  }

  async findDirectById(
    orgId: string,
    id: string,
    tx?: Transaction,
  ): Promise<DirectInvitation | null> {
    const row = await this.db(tx).directInvitation.findFirst({ where: { id, orgId } });
    return row ? mapDirect(row) : null;
  }

  async listDirectPending(
    orgId: string,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<DirectInvitation>; nextCursor: string | null }> {
    const take = limit + 1;
    const rows = await this.db(tx).directInvitation.findMany({
      where: {
        orgId,
        acceptedAt: null,
        revokedAt: null,
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take,
    });
    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map(mapDirect);
    return {
      items,
      nextCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null,
    };
  }

  async publicValidity(
    codeHash: string,
  ): Promise<{ valid: boolean; orgName: string } | null> {
    const rows = await this.prisma.$queryRaw<
      Array<{ valid: boolean; org_name: string }>
    >`SELECT * FROM invitation_code_public_validity(${codeHash})`;
    const row = rows[0];
    if (!row) return null;
    return { valid: row.valid, orgName: row.org_name };
  }
}
