import type { VerificationChallengeRepository } from "../../../../domain/identity/ports/VerificationChallengeRepository";
import {
  VerificationChallenge,
  type VerificationPurpose,
} from "../../../../domain/identity/entities/VerificationChallenge";
import { PasswordResetGrant } from "../../../../domain/identity/entities/PasswordResetGrant";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

export class PrismaVerificationChallengeRepository
  implements VerificationChallengeRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async save(challenge: VerificationChallenge, tx?: Transaction): Promise<void> {
    const p = challenge.toProps();
    await this.db(tx).verificationChallenge.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        userId: p.userId,
        normalizedEmail: p.normalizedEmail,
        purpose: p.purpose,
        codeDigest: p.codeDigest,
        digestKeyVersion: p.digestKeyVersion,
        status: p.status,
        expiresAt: p.expiresAt,
        consumedAt: p.consumedAt,
        invalidatedAt: p.invalidatedAt,
        failedAttempts: p.failedAttempts,
        maxAttempts: p.maxAttempts,
        requestedIpHash: p.requestedIpHash,
        requestedUserAgentHash: p.requestedUserAgentHash,
        lastAttemptAt: p.lastAttemptAt,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      },
      update: {
        status: p.status,
        consumedAt: p.consumedAt,
        invalidatedAt: p.invalidatedAt,
        failedAttempts: p.failedAttempts,
        lastAttemptAt: p.lastAttemptAt,
        updatedAt: p.updatedAt,
      },
    });
  }

  async findById(id: string, tx?: Transaction): Promise<VerificationChallenge | null> {
    const row = await this.db(tx).verificationChallenge.findUnique({ where: { id } });
    if (!row) return null;
    return VerificationChallenge.create({
      id: row.id,
      userId: row.userId,
      normalizedEmail: row.normalizedEmail,
      purpose: row.purpose as VerificationPurpose,
      codeDigest: row.codeDigest,
      digestKeyVersion: row.digestKeyVersion,
      status: row.status as VerificationChallenge["status"],
      expiresAt: row.expiresAt,
      consumedAt: row.consumedAt,
      invalidatedAt: row.invalidatedAt,
      failedAttempts: row.failedAttempts,
      maxAttempts: row.maxAttempts,
      requestedIpHash: row.requestedIpHash,
      requestedUserAgentHash: row.requestedUserAgentHash,
      lastAttemptAt: row.lastAttemptAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  async recordFailedAttempt(
    id: string,
    now: Date,
    tx?: Transaction,
  ): Promise<void> {
    await this.db(tx).$executeRaw`
      UPDATE "verification_challenges"
      SET
        "failed_attempts" = "failed_attempts" + 1,
        "last_attempt_at" = ${now},
        "status" = CASE
          WHEN "failed_attempts" + 1 >= "max_attempts"
            THEN 'ATTEMPTS_EXHAUSTED'
          ELSE "status"
        END,
        "updated_at" = ${now}
      WHERE "id" = ${id}::uuid
        AND "status" = 'PENDING'
        AND "expires_at" > ${now}
    `;
  }

  async consumeChallenge(
    id: string,
    now: Date,
    tx?: Transaction,
  ): Promise<boolean> {
    const rows = await this.db(tx).$queryRaw<Array<{ id: string }>>`
      UPDATE "verification_challenges"
      SET
        "status" = 'CONSUMED',
        "consumed_at" = ${now},
        "last_attempt_at" = ${now},
        "updated_at" = ${now}
      WHERE "id" = ${id}::uuid
        AND "status" = 'PENDING'
        AND "expires_at" > ${now}
        AND "failed_attempts" < "max_attempts"
      RETURNING "id"
    `;
    return rows.length === 1;
  }

  async invalidateActiveFor(
    purpose: VerificationPurpose,
    normalizedEmail: string,
    now: Date,
    tx?: Transaction,
  ): Promise<void> {
    await this.db(tx).verificationChallenge.updateMany({
      where: {
        purpose,
        normalizedEmail,
        status: "PENDING",
      },
      data: {
        status: "INVALIDATED",
        invalidatedAt: now,
        updatedAt: now,
      },
    });
  }

  async saveGrant(grant: PasswordResetGrant, tx?: Transaction): Promise<void> {
    const p = grant.toProps();
    await this.db(tx).passwordResetGrant.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        userId: p.userId,
        tokenDigest: p.tokenDigest,
        digestKeyVersion: p.digestKeyVersion,
        expiresAt: p.expiresAt,
        consumedAt: p.consumedAt,
        createdAt: p.createdAt,
      },
      update: {
        consumedAt: p.consumedAt,
      },
    });
  }

  async findGrantByTokenDigest(
    tokenDigest: string,
    tx?: Transaction,
  ): Promise<PasswordResetGrant | null> {
    const row = await this.db(tx).passwordResetGrant.findUnique({
      where: { tokenDigest },
    });
    if (!row) return null;
    return PasswordResetGrant.create({
      id: row.id,
      userId: row.userId,
      tokenDigest: row.tokenDigest,
      digestKeyVersion: row.digestKeyVersion,
      expiresAt: row.expiresAt,
      consumedAt: row.consumedAt,
      createdAt: row.createdAt,
    });
  }

  async consumeGrantByTokenDigest(
    tokenDigest: string,
    now: Date,
    tx?: Transaction,
  ): Promise<{ userId: string } | null> {
    const rows = await this.db(tx).$queryRaw<Array<{ user_id: string }>>`
      UPDATE "password_reset_grants"
      SET "consumed_at" = ${now}
      WHERE "token_digest" = ${tokenDigest}
        AND "consumed_at" IS NULL
        AND "expires_at" > ${now}
      RETURNING "user_id"
    `;
    const row = rows[0];
    return row ? { userId: row.user_id } : null;
  }

  async invalidateGrantsForUser(
    userId: string,
    now: Date,
    tx?: Transaction,
  ): Promise<void> {
    await this.db(tx).passwordResetGrant.updateMany({
      where: { userId, consumedAt: null },
      data: { consumedAt: now },
    });
  }
}
