import type { TeamRepository } from "../../../../domain/team/ports/TeamRepository";
import {
  Team,
  TeamInvitation,
  TeamJoinRequest,
  TeamMembership,
  type TeamInvitationStatus,
  type TeamJoinRequestStatus,
} from "../../../../domain/team/entities/Team";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

function mapTeam(row: {
  id: string;
  orgId: string;
  challengeId: string;
  name: string;
  slug: string | null;
  description: string | null;
  publicVisible: boolean;
  maxMembers: number;
  leadParticipantId: string;
  status: string;
  version: number;
  roundId: string | null;
  trackId: string | null;
  createdAt: Date;
  updatedAt: Date;
}): Team {
  return Team.create({
    ...row,
    status: row.status as
      | "FORMING"
      | "ACTIVE"
      | "LOCKED"
      | "WITHDRAWN"
      | "DISQUALIFIED",
  });
}

function mapMembership(row: {
  id: string;
  orgId: string;
  teamId: string;
  participantId: string;
  participant?: { userId: string };
  participantUserId?: string;
  role: string;
  status?: string;
  version?: number;
  joinedAt?: Date | null;
  leftAt?: Date | null;
  createdAt: Date;
}): TeamMembership {
  return TeamMembership.create({
    ...row,
    participantUserId: row.participantUserId ?? row.participant?.userId ?? "",
    role: row.role as "LEAD" | "MEMBER",
    status: (row.status ?? "ACTIVE") as "INVITED" | "ACTIVE" | "LEFT" | "REMOVED",
    version: row.version ?? 1,
    joinedAt: row.joinedAt ?? null,
    leftAt: row.leftAt ?? null,
  });
}

function mapInvitation(row: {
  id: string;
  orgId: string;
  teamId: string;
  invitedUserId: string | null;
  invitedEmail: string | null;
  tokenHash: string;
  status: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}): TeamInvitation {
  return TeamInvitation.create({
    ...row,
    status: row.status as TeamInvitationStatus,
  });
}

function mapJoinRequest(row: {
  id: string;
  orgId: string;
  teamId: string;
  participantId: string;
  status: string;
  message: string | null;
  decidedAt: Date | null;
  decidedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}): TeamJoinRequest {
  return TeamJoinRequest.create({
    ...row,
    status: row.status as TeamJoinRequestStatus,
  });
}

export class PrismaTeamRepository implements TeamRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async findById(orgId: string, teamId: string, tx?: Transaction): Promise<Team | null> {
    const row = await this.db(tx).team.findFirst({ where: { id: teamId, orgId } });
    return row ? mapTeam(row) : null;
  }

  async save(team: Team, tx?: Transaction): Promise<void> {
    const p = team.toProps();
    await this.db(tx).team.upsert({
      where: { id: p.id },
      create: { ...p },
      update: {
        name: p.name,
        slug: p.slug,
        description: p.description,
        publicVisible: p.publicVisible,
        maxMembers: p.maxMembers,
        leadParticipantId: p.leadParticipantId,
        status: p.status,
        version: p.version,
        roundId: p.roundId,
        trackId: p.trackId,
        updatedAt: p.updatedAt,
      },
    });
  }

  async updateIfVersion(
    team: Team,
    expectedVersion: number,
    tx?: Transaction,
  ): Promise<boolean> {
    const p = team.toProps();
    const result = await this.db(tx).team.updateMany({
      where: { id: p.id, orgId: p.orgId, version: expectedVersion },
      data: {
        status: team.status,
        version: team.version,
        updatedAt: p.updatedAt,
      },
    });
    return result.count === 1;
  }

  async listByChallenge(
    orgId: string,
    challengeId: string,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<Team>; nextCursor: string | null }> {
    const take = limit + 1;
    const rows = await this.db(tx).team.findMany({
      where: {
        orgId,
        challengeId,
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take,
    });
    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map(mapTeam);
    return { items, nextCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null };
  }

  async countMembers(teamId: string, tx?: Transaction): Promise<number> {
    return this.db(tx).teamMembership.count({ where: { teamId, status: "ACTIVE" } });
  }

  async tryAddMember(
    membership: TeamMembership,
    maxMembers: number,
    tx?: Transaction,
  ): Promise<boolean> {
    const p = membership.toProps();
    if (!p.participantId) return false;
    const rows = await this.db(tx).$queryRaw<Array<{ joined: boolean }>>`
      SELECT app_security.join_team_with_capacity(
        ${p.id}::uuid,
        ${p.teamId}::uuid,
        ${p.participantId}::uuid,
        ${maxMembers},
        ${p.joinedAt ?? p.createdAt}
      ) AS joined
    `;
    return rows[0]?.joined === true;
  }

  async findMembership(
    teamId: string,
    userId: string,
    tx?: Transaction,
  ): Promise<TeamMembership | null> {
    const row = await this.db(tx).teamMembership.findFirst({
      where: {
        teamId,
        participant: { userId },
      },
      include: { participant: { select: { userId: true } } },
    });
    return row?.status === "ACTIVE" ? mapMembership(row) : null;
  }

  async listMemberships(
    teamId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<TeamMembership>> {
    const rows = await this.db(tx).teamMembership.findMany({
      where: { teamId, status: "ACTIVE" },
      orderBy: { createdAt: "asc" },
      include: { participant: { select: { userId: true } } },
    });
    return rows.map(mapMembership);
  }

  async transferLead(
    teamId: string,
    targetUserId: string,
    at: Date,
    tx?: Transaction,
  ): Promise<boolean> {
    const db = this.db(tx);
    const teamRows = await db.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM teams WHERE id = ${teamId}::uuid FOR UPDATE
    `;
    if (teamRows.length === 0) return false;

    await db.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM team_memberships WHERE team_id = ${teamId}::uuid FOR UPDATE
    `;
    const target = await db.teamMembership.findFirst({
      where: {
        teamId,
        participant: { userId: targetUserId },
        status: "ACTIVE",
      },
    });
    if (!target) return false;

    await db.teamMembership.updateMany({
      where: { teamId, status: "ACTIVE", role: "LEAD" },
      data: { role: "MEMBER", version: { increment: 1 } },
    });
    await db.teamMembership.update({
      where: { id: target.id },
      data: { role: "LEAD", version: { increment: 1 } },
    });
    await db.team.update({
      where: { id: teamId },
      data: {
        leadParticipantId: target.participantId,
        updatedAt: at,
        version: { increment: 1 },
      },
    });
    return true;
  }

  async markMembershipLeft(
    teamId: string,
    userId: string,
    at: Date,
    tx?: Transaction,
  ): Promise<void> {
    await this.db(tx).teamMembership.updateMany({
      where: { teamId, participant: { userId }, status: "ACTIVE" },
      data: { status: "LEFT", leftAt: at, version: { increment: 1 } },
    });
  }

  async markMembershipRemoved(
    teamId: string,
    userId: string,
    at: Date,
    tx?: Transaction,
  ): Promise<void> {
    await this.db(tx).teamMembership.updateMany({
      where: { teamId, participant: { userId }, status: "ACTIVE" },
      data: { status: "REMOVED", leftAt: at, version: { increment: 1 } },
    });
  }

  async findUserTeamInChallenge(
    challengeId: string,
    userId: string,
    tx?: Transaction,
  ): Promise<Team | null> {
    const membership = await this.db(tx).teamMembership.findFirst({
      where: { participant: { userId }, status: "ACTIVE", team: { challengeId } },
      include: { team: true },
    });
    return membership ? mapTeam(membership.team) : null;
  }

  async hasSubmission(teamId: string, tx?: Transaction): Promise<boolean> {
    const count = await this.db(tx).submission.count({ where: { teamId } });
    return count > 0;
  }

  async findInvitableUser(
    teamId: string,
    userId: string,
    tx: Transaction,
  ): Promise<{ userId: string; email: string } | null> {
    const rows = await this.db(tx).$queryRaw<
      Array<{ user_id: string; email: string }>
    >`
      SELECT user_id, email::text
      FROM app_security.team_invitation_target(
        ${teamId}::uuid,
        ${userId}::uuid
      )
    `;
    const row = rows[0];
    return row ? { userId: row.user_id, email: row.email } : null;
  }

  async saveInvitation(invitation: TeamInvitation, tx?: Transaction): Promise<void> {
    const p = invitation.toProps();
    await this.db(tx).teamInvitation.create({ data: p });
  }

  async findInvitationByTokenHash(
    tokenHash: string,
    tx?: Transaction,
  ): Promise<TeamInvitation | null> {
    const row = await this.db(tx).teamInvitation.findUnique({
      where: { tokenHash },
    });
    return row ? mapInvitation(row) : null;
  }

  async findInvitationById(
    invitationId: string,
    tx?: Transaction,
  ): Promise<TeamInvitation | null> {
    const row = await this.db(tx).teamInvitation.findUnique({
      where: { id: invitationId },
    });
    return row ? mapInvitation(row) : null;
  }

  async listInvitationsForTeam(
    teamId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<TeamInvitation>> {
    const rows = await this.db(tx).teamInvitation.findMany({
      where: { teamId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return rows.map(mapInvitation);
  }

  async consumeInvitation(
    invitationId: string,
    status: "ACCEPTED" | "REJECTED" | "REVOKED",
    actorUserId: string,
    at: Date,
    tx?: Transaction,
  ): Promise<boolean> {
    const db = this.db(tx);
    const actor = await db.user.findUnique({
      where: { id: actorUserId },
      select: { email: true },
    });
    if (!actor) return false;
    const result = await db.teamInvitation.updateMany({
      where: {
        id: invitationId,
        status: "PENDING",
        expiresAt: { gt: at },
        ...(status === "REVOKED"
          ? {}
          : {
              OR: [
                { invitedUserId: actorUserId },
                { invitedEmail: actor.email },
              ],
            }),
      },
      data: {
        status,
        acceptedAt: status === "ACCEPTED" ? at : undefined,
        revokedAt: status === "REVOKED" ? at : undefined,
        updatedAt: at,
      },
    });
    return result.count === 1;
  }

  async acceptInvitationAndJoin(
    input: {
      readonly invitationId: string;
      readonly actorUserId: string;
      readonly membershipId: string;
      readonly maximumMembers: number;
      readonly at: Date;
    },
    tx: Transaction,
  ): Promise<boolean> {
    const rows = await this.db(tx).$queryRaw<Array<{ accepted: boolean }>>`
      SELECT app_security.accept_team_invitation(
        ${input.invitationId}::uuid,
        ${input.actorUserId}::uuid,
        ${input.membershipId}::uuid,
        ${input.maximumMembers},
        ${input.at}
      ) AS accepted
    `;
    return rows[0]?.accepted === true;
  }

  async saveJoinRequest(request: TeamJoinRequest, tx?: Transaction): Promise<void> {
    await this.db(tx).teamJoinRequest.create({ data: request.toProps() });
  }

  async findPendingJoinRequest(
    teamId: string,
    participantId: string,
    tx?: Transaction,
  ): Promise<TeamJoinRequest | null> {
    const row = await this.db(tx).teamJoinRequest.findFirst({
      where: { teamId, participantId, status: "PENDING" },
    });
    return row ? mapJoinRequest(row) : null;
  }

  async findJoinRequestById(
    requestId: string,
    tx?: Transaction,
  ): Promise<TeamJoinRequest | null> {
    const row = await this.db(tx).teamJoinRequest.findUnique({
      where: { id: requestId },
    });
    return row ? mapJoinRequest(row) : null;
  }

  async listJoinRequestsForTeam(
    teamId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<TeamJoinRequest>> {
    const rows = await this.db(tx).teamJoinRequest.findMany({
      where: { teamId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return rows.map(mapJoinRequest);
  }

  async decideJoinRequest(
    requestId: string,
    status: "APPROVED" | "REJECTED" | "WITHDRAWN",
    actorUserId: string,
    at: Date,
    tx?: Transaction,
  ): Promise<boolean> {
    const result = await this.db(tx).teamJoinRequest.updateMany({
      where: {
        id: requestId,
        status: "PENDING",
        ...(status === "WITHDRAWN"
          ? { participant: { userId: actorUserId } }
          : {}),
      },
      data: {
        status,
        decidedAt: at,
        decidedByUserId: actorUserId,
        updatedAt: at,
      },
    });
    return result.count === 1;
  }

  async approveJoinRequestAndJoin(
    input: {
      readonly requestId: string;
      readonly actorUserId: string;
      readonly membershipId: string;
      readonly maximumMembers: number;
      readonly at: Date;
    },
    tx: Transaction,
  ): Promise<boolean> {
    const rows = await this.db(tx).$queryRaw<Array<{ approved: boolean }>>`
      SELECT app_security.approve_team_join_request(
        ${input.requestId}::uuid,
        ${input.actorUserId}::uuid,
        ${input.membershipId}::uuid,
        ${input.maximumMembers},
        ${input.at}
      ) AS approved
    `;
    return rows[0]?.approved === true;
  }
}
