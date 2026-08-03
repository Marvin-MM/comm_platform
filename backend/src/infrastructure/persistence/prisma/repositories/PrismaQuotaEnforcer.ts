import type {
  QuotaCheckInput,
  QuotaEnforcer,
  QuotaResource,
} from "../../../../domain/shared-kernel/ports/QuotaEnforcer";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../../../domain/shared-kernel/errors/DomainError";
import { PreconditionError } from "../../../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../../../domain/shared-kernel/result/Result";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

export interface DefaultQuotaLimits {
  readonly challengesPerOrg: number;
  readonly teamsPerChallenge: number;
  readonly activeMediaIntentsPerUser: number;
  readonly announcementsPerOrgDay: number;
}

/**
 * Race-safe quotas via transaction-local advisory locks + COUNT queries.
 * Optional per-org overrides in org_quota_overrides.
 */
export class PrismaQuotaEnforcer implements QuotaEnforcer {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly defaults: DefaultQuotaLimits,
  ) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async assertWithinLimit(
    input: QuotaCheckInput,
    tx?: Transaction,
  ): Promise<Result<void, DomainError>> {
    const units = input.units ?? 1;
    if (units < 1) return ok(undefined);

    const limit = await this.resolveLimit(input.resource, input.orgId ?? null, tx);
    if (limit <= 0) {
      // 0 = unlimited (ops escape hatch)
      return ok(undefined);
    }

    const lockKey = this.lockKey(input);
    await this.db(tx).$executeRaw`
      SELECT pg_advisory_xact_lock(hashtext(${lockKey}))
    `;

    const current = await this.countUsage(input, tx);
    if (current + units > limit) {
      return err(
        new PreconditionError(`Quota exceeded for ${input.resource}`, {
          code: "QUOTA_EXCEEDED",
          resource: input.resource,
          limit,
          current,
          requested: units,
        }),
      );
    }
    return ok(undefined);
  }

  private lockKey(input: QuotaCheckInput): string {
    switch (input.resource) {
      case "challenges_per_org":
        return `quota:challenges:${input.orgId ?? ""}`;
      case "teams_per_challenge":
        return `quota:teams:${input.challengeId ?? ""}`;
      case "active_media_intents_per_user":
        return `quota:media:${input.userId ?? ""}`;
      case "announcements_per_org_day":
        return `quota:ann:${input.orgId ?? ""}`;
      default:
        return `quota:unknown`;
    }
  }

  private async resolveLimit(
    resource: QuotaResource,
    orgId: string | null,
    tx?: Transaction,
  ): Promise<number> {
    if (orgId) {
      const row = await this.db(tx).orgQuotaOverride.findUnique({
        where: { orgId_resource: { orgId, resource } },
      });
      if (row) return row.limitValue;
    }
    switch (resource) {
      case "challenges_per_org":
        return this.defaults.challengesPerOrg;
      case "teams_per_challenge":
        return this.defaults.teamsPerChallenge;
      case "active_media_intents_per_user":
        return this.defaults.activeMediaIntentsPerUser;
      case "announcements_per_org_day":
        return this.defaults.announcementsPerOrgDay;
      default:
        return 0;
    }
  }

  private async countUsage(input: QuotaCheckInput, tx?: Transaction): Promise<number> {
    const db = this.db(tx);
    switch (input.resource) {
      case "challenges_per_org": {
        if (!input.orgId) return 0;
        return db.challenge.count({ where: { orgId: input.orgId } });
      }
      case "teams_per_challenge": {
        if (!input.challengeId) return 0;
        return db.team.count({
          where: {
            challengeId: input.challengeId,
            status: { notIn: ["WITHDRAWN", "DISQUALIFIED"] },
          },
        });
      }
      case "active_media_intents_per_user": {
        if (!input.userId) return 0;
        return db.mediaUploadIntent.count({
          where: {
            userId: input.userId,
            status: { in: ["CREATED", "UPLOADED", "VERIFIED"] },
            expiresAt: { gt: new Date() },
          },
        });
      }
      case "announcements_per_org_day": {
        if (!input.orgId) return 0;
        const dayStart = new Date();
        dayStart.setUTCHours(0, 0, 0, 0);
        return db.announcement.count({
          where: { orgId: input.orgId, createdAt: { gte: dayStart } },
        });
      }
      default:
        return 0;
    }
  }
}
