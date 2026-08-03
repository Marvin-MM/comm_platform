import { describe, expect, test } from "bun:test";
import { TransferTeamLeadUseCase } from "../../../../src/application/team/TransferTeamLeadUseCase";
import { OrgMembership } from "../../../../src/domain/organization/entities/OrgMembership";
import type { MembershipRepository } from "../../../../src/domain/organization/ports/MembershipRepository";
import type { Transaction, UnitOfWork } from "../../../../src/domain/shared-kernel/ports/UnitOfWork";
import { Team, TeamMembership } from "../../../../src/domain/team/entities/Team";
import type { TeamRepository } from "../../../../src/domain/team/ports/TeamRepository";

class FakeUow implements UnitOfWork {
  async run<T>(_ctx: unknown, work: (tx: Transaction) => Promise<T>): Promise<T> {
    return work({});
  }
  async execute<T>(_ctx: unknown, operation: (tx: Transaction) => Promise<T>): Promise<T> {
    return operation({});
  }
}

describe("TransferTeamLeadUseCase", () => {
  const now = new Date("2026-06-01T12:00:00Z");
  const orgId = "11111111-1111-4111-8111-111111111111";
  const teamId = "33333333-3333-4333-8333-333333333333";
  const leadId = "77777777-7777-4777-8777-777777777777";
  const memberId = "55555555-5555-4555-8555-555555555555";
  const outsiderId = "88888888-8888-4888-8888-888888888888";

  function membership(userId: string, role: "LEAD" | "MEMBER", participantId: string) {
    return TeamMembership.create({
      id: `tm-${userId}`,
      orgId,
      teamId,
      participantId,
      participantUserId: userId,
      role,
      status: "ACTIVE",
      version: 1,
      joinedAt: now,
      leftAt: null,
      createdAt: now,
    });
  }

  function orgMemberships(): MembershipRepository {
    return {
      findByOrgAndUser: async (_o, userId) =>
        userId === outsiderId
          ? null
          : OrgMembership.create({
              id: `om-${userId}`,
              orgId,
              userId,
              role: "MEMBER",
              active: true,
              createdAt: now,
              updatedAt: now,
            }),
      findActiveByUser: async () => [],
      listByOrg: async () => ({ items: [], nextCursor: null }),
      save: async () => undefined,
      countActiveOwners: async () => 1,
      countActiveByRole: async () => 1,
    };
  }

  function teams(rows: TeamMembership[]): TeamRepository {
    return {
      findById: async () =>
        Team.create({
          id: teamId,
          orgId,
          challengeId: "22222222-2222-4222-8222-222222222222",
          name: "Team",
          publicVisible: false,
          maxMembers: 5,
          leadParticipantId: "99999999-9999-4999-8999-999999999991",
          status: "ACTIVE",
          version: 1,
          createdAt: now,
          updatedAt: now,
        }),
      save: async () => undefined,
      updateIfVersion: async () => true,
      listByChallenge: async () => ({ items: [], nextCursor: null }),
      countMembers: async () => rows.filter((m) => m.active).length,
      tryAddMember: async () => true,
      findMembership: async (_teamId, userId) =>
        rows.find((m) => m.participantUserId === userId && m.active) ?? null,
      listMemberships: async () => rows.filter((m) => m.active),
      transferLead: async (_teamId, targetUserId) => {
        const target = rows.find(
          (m) => m.participantUserId === targetUserId && m.active,
        );
        if (!target?.participantId) return false;
        rows.splice(
          0,
          rows.length,
          ...rows.map((m) =>
            TeamMembership.create({
              ...m.toProps(),
              role: m.participantUserId === targetUserId ? "LEAD" : "MEMBER",
              version: m.version + 1,
            }),
          ),
        );
        return true;
      },
      markMembershipLeft: async () => undefined,
      markMembershipRemoved: async () => undefined,
      findUserTeamInChallenge: async () => null,
      hasSubmission: async () => false,
    };
  }

  test("team lead transfers leadership to an active participant member", async () => {
    const rows = [
      membership(leadId, "LEAD", "99999999-9999-4999-8999-999999999991"),
      membership(memberId, "MEMBER", "99999999-9999-4999-8999-999999999992"),
    ];
    const uc = new TransferTeamLeadUseCase(teams(rows), orgMemberships(), new FakeUow(), {
      now: () => now,
    });

    const result = await uc.execute({
      actorUserId: leadId,
      orgId,
      teamId,
      targetUserId: memberId,
    });

    expect(result.ok).toBe(true);
    expect(rows.find((m) => m.participantUserId === memberId)?.role).toBe("LEAD");
  });

  test("non-lead non-admin cannot transfer leadership", async () => {
    const rows = [
      membership(leadId, "LEAD", "99999999-9999-4999-8999-999999999991"),
      membership(memberId, "MEMBER", "99999999-9999-4999-8999-999999999992"),
    ];
    const uc = new TransferTeamLeadUseCase(teams(rows), orgMemberships(), new FakeUow(), {
      now: () => now,
    });

    const result = await uc.execute({
      actorUserId: memberId,
      orgId,
      teamId,
      targetUserId: leadId,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("FORBIDDEN");
  });

  test("target must be backed by an active challenge participant", async () => {
    const rows = [
      membership(leadId, "LEAD", "99999999-9999-4999-8999-999999999991"),
      membership(memberId, "MEMBER", ""),
    ];
    const uc = new TransferTeamLeadUseCase(teams(rows), orgMemberships(), new FakeUow(), {
      now: () => now,
    });

    const result = await uc.execute({
      actorUserId: leadId,
      orgId,
      teamId,
      targetUserId: memberId,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("FORBIDDEN");
  });
});
