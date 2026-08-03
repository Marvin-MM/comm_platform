import type {
  ChallengeListFilter,
  ChallengeRepository,
} from "../../../../domain/challenge/ports/ChallengeRepository";
import {
  Challenge,
  type ChallengeVisibility,
  type RegistrationMode,
} from "../../../../domain/challenge/entities/Challenge";
import type { ChallengeAdminStatus } from "../../../../domain/challenge/entities/ChallengePhase";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

type ChallengeRow = {
  id: string;
  orgId: string;
  title: string;
  slug: string;
  description: string | null;
  administrativeStatus: string;
  visibility: string;
  timezone?: string | null;
  registrationMode?: string | null;
  registrationApprovalRequired?: boolean | null;
  scheduleVersion?: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  submissionDeadline: Date | null;
  registrationOpensAt?: Date | null;
  registrationClosesAt?: Date | null;
  teamFormationOpensAt?: Date | null;
  teamFormationClosesAt?: Date | null;
  publishedAt?: Date | null;
  cancelledAt?: Date | null;
  archivedAt?: Date | null;
  tags: string[];
  allowMultipleTeams: boolean;
  resultsPublic: boolean;
  submissionsPublic: boolean;
  maxTeamSize: number;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

function mapChallenge(row: ChallengeRow): Challenge {
  return Challenge.create({
    id: row.id,
    orgId: row.orgId,
    title: row.title,
    slug: row.slug,
    description: row.description,
    administrativeStatus: row.administrativeStatus as ChallengeAdminStatus,
    visibility: row.visibility as ChallengeVisibility,
    timezone: row.timezone ?? "UTC",
    registrationMode: (row.registrationMode as RegistrationMode | null) ?? "OPEN",
    registrationApprovalRequired: row.registrationApprovalRequired ?? false,
    scheduleVersion: row.scheduleVersion ?? 1,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    submissionDeadline: row.submissionDeadline,
    registrationOpensAt: row.registrationOpensAt ?? row.startsAt,
    registrationClosesAt: row.registrationClosesAt ?? row.submissionDeadline,
    teamFormationOpensAt: row.teamFormationOpensAt ?? null,
    teamFormationClosesAt: row.teamFormationClosesAt ?? null,
    publishedAt: row.publishedAt ?? null,
    cancelledAt: row.cancelledAt ?? null,
    archivedAt: row.archivedAt ?? null,
    tags: row.tags,
    allowMultipleTeams: row.allowMultipleTeams,
    resultsPublic: row.resultsPublic,
    submissionsPublic: row.submissionsPublic,
    maxTeamSize: row.maxTeamSize,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export class PrismaChallengeRepository implements ChallengeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async findById(orgId: string, id: string, tx?: Transaction): Promise<Challenge | null> {
    const row = await this.db(tx).challenge.findFirst({ where: { id, orgId } });
    return row ? mapChallenge(row as ChallengeRow) : null;
  }

  async findByIdForUpdate(
    orgId: string,
    id: string,
    tx?: Transaction,
  ): Promise<Challenge | null> {
    const rows = await this.db(tx).$queryRawUnsafe<ChallengeRow[]>(
      `
      SELECT
        id, org_id AS "orgId", title, slug, description,
        administrative_status AS "administrativeStatus",
        visibility, timezone,
        registration_mode AS "registrationMode",
        registration_approval_required AS "registrationApprovalRequired",
        schedule_version AS "scheduleVersion",
        starts_at AS "startsAt", ends_at AS "endsAt",
        submission_deadline AS "submissionDeadline",
        registration_opens_at AS "registrationOpensAt",
        registration_closes_at AS "registrationClosesAt",
        team_formation_opens_at AS "teamFormationOpensAt",
        team_formation_closes_at AS "teamFormationClosesAt",
        published_at AS "publishedAt",
        cancelled_at AS "cancelledAt",
        archived_at AS "archivedAt",
        tags,
        allow_multiple_teams AS "allowMultipleTeams",
        results_public AS "resultsPublic",
        submissions_public AS "submissionsPublic",
        max_team_size AS "maxTeamSize",
        version, created_at AS "createdAt", updated_at AS "updatedAt"
      FROM app_security.lock_challenge_for_submission($2::uuid, $1::uuid)
      `,
      id,
      orgId,
    );
    const row = rows[0];
    return row ? mapChallenge(row) : null;
  }

  async findByIdGlobal(id: string, tx?: Transaction): Promise<Challenge | null> {
    const row = await this.db(tx).challenge.findUnique({ where: { id } });
    return row ? mapChallenge(row as ChallengeRow) : null;
  }

  async findManyByIdsGlobal(
    ids: ReadonlyArray<string>,
    tx?: Transaction,
  ): Promise<ReadonlyArray<Challenge>> {
    if (ids.length === 0) return [];
    const rows = await this.db(tx).challenge.findMany({
      // De-duplicated because a caller hydrating a list may legitimately hold the same id
      // twice, and `IN` with repeats is wasted work.
      where: { id: { in: [...new Set(ids)] } },
    });
    return rows.map((row) => mapChallenge(row as ChallengeRow));
  }

  async findBySlug(orgId: string, slug: string, tx?: Transaction): Promise<Challenge | null> {
    const row = await this.db(tx).challenge.findUnique({
      where: { orgId_slug: { orgId, slug } },
    });
    return row ? mapChallenge(row as ChallengeRow) : null;
  }

  async save(challenge: Challenge, tx?: Transaction): Promise<void> {
    const p = challenge.toProps();
    const data = {
      id: p.id,
      orgId: p.orgId,
      title: p.title,
      slug: p.slug,
      description: p.description,
      administrativeStatus: p.administrativeStatus,
      visibility: p.visibility,
      timezone: p.timezone,
      registrationMode: p.registrationMode,
      registrationApprovalRequired: p.registrationApprovalRequired,
      scheduleVersion: p.scheduleVersion,
      startsAt: p.startsAt,
      endsAt: p.endsAt,
      submissionDeadline: p.submissionDeadline,
      registrationOpensAt: p.registrationOpensAt,
      registrationClosesAt: p.registrationClosesAt,
      teamFormationOpensAt: p.teamFormationOpensAt,
      teamFormationClosesAt: p.teamFormationClosesAt,
      publishedAt: p.publishedAt,
      cancelledAt: p.cancelledAt,
      archivedAt: p.archivedAt,
      tags: [...p.tags],
      allowMultipleTeams: p.allowMultipleTeams,
      resultsPublic: p.resultsPublic,
      submissionsPublic: p.submissionsPublic,
      maxTeamSize: p.maxTeamSize,
      version: p.version,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
    await this.db(tx).challenge.upsert({
      where: { id: p.id },
      create: data,
      update: {
        title: data.title,
        description: data.description,
        administrativeStatus: data.administrativeStatus,
        visibility: data.visibility,
        timezone: data.timezone,
        registrationMode: data.registrationMode,
        registrationApprovalRequired: data.registrationApprovalRequired,
        scheduleVersion: data.scheduleVersion,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
        submissionDeadline: data.submissionDeadline,
        registrationOpensAt: data.registrationOpensAt,
        registrationClosesAt: data.registrationClosesAt,
        teamFormationOpensAt: data.teamFormationOpensAt,
        teamFormationClosesAt: data.teamFormationClosesAt,
        publishedAt: data.publishedAt,
        cancelledAt: data.cancelledAt,
        archivedAt: data.archivedAt,
        tags: data.tags,
        allowMultipleTeams: data.allowMultipleTeams,
        resultsPublic: data.resultsPublic,
        submissionsPublic: data.submissionsPublic,
        maxTeamSize: data.maxTeamSize,
        version: data.version,
        updatedAt: data.updatedAt,
      },
    });
  }

  async updateIfVersion(
    challenge: Challenge,
    expectedVersion: number,
    tx?: Transaction,
  ): Promise<boolean> {
    const p = challenge.toProps();
    const result = await this.db(tx).challenge.updateMany({
      where: { id: p.id, orgId: p.orgId, version: expectedVersion },
      data: {
        title: p.title,
        description: p.description,
        administrativeStatus: p.administrativeStatus,
        visibility: p.visibility,
        timezone: p.timezone,
        registrationMode: p.registrationMode,
        registrationApprovalRequired: p.registrationApprovalRequired,
        scheduleVersion: p.scheduleVersion,
        startsAt: p.startsAt,
        endsAt: p.endsAt,
        submissionDeadline: p.submissionDeadline,
        registrationOpensAt: p.registrationOpensAt,
        registrationClosesAt: p.registrationClosesAt,
        teamFormationOpensAt: p.teamFormationOpensAt,
        teamFormationClosesAt: p.teamFormationClosesAt,
        publishedAt: p.publishedAt,
        cancelledAt: p.cancelledAt,
        archivedAt: p.archivedAt,
        tags: [...p.tags],
        allowMultipleTeams: p.allowMultipleTeams,
        resultsPublic: p.resultsPublic,
        submissionsPublic: p.submissionsPublic,
        maxTeamSize: p.maxTeamSize,
        version: p.version,
        updatedAt: p.updatedAt,
      },
    });
    return result.count === 1;
  }

  async list(
    filter: ChallengeListFilter,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<Challenge>; nextCursor: string | null }> {
    const take = filter.limit + 1;
    const rows = await this.db(tx).challenge.findMany({
      where: {
        ...(filter.orgId ? { orgId: filter.orgId } : {}),
        ...(filter.administrativeStatus
          ? { administrativeStatus: filter.administrativeStatus }
          : {}),
        ...(filter.visibility ? { visibility: filter.visibility } : {}),
        ...(filter.tagsAny?.length
          ? { tags: { hasSome: [...filter.tagsAny] } }
          : filter.tag
            ? { tags: { has: filter.tag } }
            : {}),
        ...(filter.startsAfter || filter.startsBefore
          ? {
              startsAt: {
                ...(filter.startsAfter ? { gte: filter.startsAfter } : {}),
                ...(filter.startsBefore ? { lte: filter.startsBefore } : {}),
              },
            }
          : {}),
        ...(filter.endsAfter || filter.endsBefore
          ? {
              endsAt: {
                ...(filter.endsAfter ? { gte: filter.endsAfter } : {}),
                ...(filter.endsBefore ? { lte: filter.endsBefore } : {}),
              },
            }
          : {}),
        ...(filter.registrationOpenOnly && filter.now
          ? {
              registrationMode: "OPEN",
              registrationOpensAt: { lte: filter.now },
              registrationClosesAt: { gt: filter.now },
            }
          : {}),
        ...(filter.submissionsOpenOnly && filter.now
          ? {
              rounds: {
                some: {
                  submissionOpensAt: { lte: filter.now },
                  submissionClosesAt: { gt: filter.now },
                },
              },
            }
          : {}),
        ...(filter.search
          ? {
              OR: [
                { title: { contains: filter.search, mode: "insensitive" as const } },
                { description: { contains: filter.search, mode: "insensitive" as const } },
              ],
            }
          : {}),
        ...(filter.cursor ? { id: { gt: filter.cursor } } : {}),
      },
      orderBy: { id: "asc" },
      take,
    });
    const items = rows.slice(0, filter.limit).map((r) => mapChallenge(r as ChallengeRow));
    const nextCursor =
      rows.length > filter.limit ? (rows[filter.limit - 1]?.id ?? null) : null;
    return { items, nextCursor };
  }

}
