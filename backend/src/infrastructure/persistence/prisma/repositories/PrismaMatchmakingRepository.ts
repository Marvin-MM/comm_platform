import type {
  MatchmakingFilter,
  MatchmakingRepository,
} from "../../../../domain/team/ports/MatchmakingRepository";
import {
  MatchmakingPost,
  type MatchmakingAvailability,
  type MatchmakingKind,
  type RemotePreference,
} from "../../../../domain/team/entities/MatchmakingPost";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

function mapPost(row: {
  id: string;
  orgId: string;
  challengeId: string;
  authorId: string;
  teamId: string | null;
  kind: string;
  title: string;
  body: string;
  skills: string[];
  openRoles: string[];
  active: boolean;
  timezone: string | null;
  availability: string | null;
  languages: string[];
  remotePreference: string | null;
  trackId: string | null;
  createdAt: Date;
  updatedAt: Date;
}): MatchmakingPost {
  return MatchmakingPost.create({
    ...row,
    kind: row.kind as MatchmakingKind,
    availability: row.availability as MatchmakingAvailability | null,
    remotePreference: row.remotePreference as RemotePreference | null,
  });
}

export class PrismaMatchmakingRepository implements MatchmakingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async save(post: MatchmakingPost, tx?: Transaction): Promise<void> {
    const p = post.toProps();
    await this.db(tx).matchmakingPost.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        orgId: p.orgId,
        challengeId: p.challengeId,
        authorId: p.authorId,
        teamId: p.teamId,
        kind: p.kind,
        title: p.title,
        body: p.body,
        skills: [...p.skills],
        openRoles: [...p.openRoles],
        active: p.active,
        timezone: p.timezone,
        availability: p.availability,
        languages: [...p.languages],
        remotePreference: p.remotePreference,
        trackId: p.trackId,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      },
      update: {
        title: p.title,
        body: p.body,
        skills: [...p.skills],
        openRoles: [...p.openRoles],
        active: p.active,
        timezone: p.timezone,
        availability: p.availability,
        languages: [...p.languages],
        remotePreference: p.remotePreference,
        trackId: p.trackId,
        updatedAt: p.updatedAt,
      },
    });
  }

  async findById(
    orgId: string,
    id: string,
    tx?: Transaction,
  ): Promise<MatchmakingPost | null> {
    const row = await this.db(tx).matchmakingPost.findFirst({
      where: { id, orgId },
    });
    return row ? mapPost(row) : null;
  }

  async listByChallenge(
    orgId: string,
    challengeId: string,
    cursor: string | null,
    limit: number,
    filter: MatchmakingFilter,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<MatchmakingPost>; nextCursor: string | null }> {
    const take = limit + 1;
    const rows = await this.db(tx).matchmakingPost.findMany({
      where: {
        orgId,
        challengeId,
        ...(filter.activeOnly ? { active: true } : {}),
        ...(filter.kind ? { kind: filter.kind } : {}),
        // `hasSome` is an *any*-match against the GIN-indexed array column, so a search for
        // several skills widens the result rather than narrowing it to posts listing all.
        ...(filter.skillsAny?.length ? { skills: { hasSome: [...filter.skillsAny] } } : {}),
        ...(filter.languagesAny?.length
          ? { languages: { hasSome: [...filter.languagesAny] } }
          : {}),
        ...(filter.timezone ? { timezone: filter.timezone } : {}),
        ...(filter.availability ? { availability: filter.availability } : {}),
        ...(filter.remotePreference
          ? { remotePreference: filter.remotePreference }
          : {}),
        ...(filter.trackId ? { trackId: filter.trackId } : {}),
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take,
    });
    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map(mapPost);
    return {
      items,
      nextCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null,
    };
  }
}
