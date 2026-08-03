import { describe, expect, test } from "bun:test";
import { RemoveTeamMemberUseCase } from "../../../../src/application/team/RemoveTeamMemberUseCase";
import type { TeamRepository } from "../../../../src/domain/team/ports/TeamRepository";
import type { MembershipRepository } from "../../../../src/domain/organization/ports/MembershipRepository";
import type { UnitOfWork, Transaction } from "../../../../src/domain/shared-kernel/ports/UnitOfWork";
import { OrgMembership } from "../../../../src/domain/organization/entities/OrgMembership";
import { Team, TeamMembership } from "../../../../src/domain/team/entities/Team";

class FakeUow implements UnitOfWork {
  async run<T>(_ctx: unknown, work: (tx: Transaction) => Promise<T>): Promise<T> {
    return work({});
  }
  async execute<T>(_ctx: unknown, operation: (tx: Transaction) => Promise<T>): Promise<T> {
    return operation({});
  }
}

describe("RemoveTeamMemberUseCase", () => {
  const now = new Date("2026-06-01T12:00:00Z");
  const orgId = "11111111-1111-4111-8111-111111111111";
  const teamId = "33333333-3333-4333-8333-333333333333";
  const leadId = "77777777-7777-4777-8777-777777777777";
  const memberId = "55555555-5555-4555-8555-555555555555";
  const outsiderId = "88888888-8888-4888-8888-888888888888";

  let members: TeamMembership[];
  let hasSubmission = false;
  let removed: string | null = null;

  function teams(): TeamRepository {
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
      countMembers: async () => members.length,
      tryAddMember: async () => true,
      findMembership: async (_t, userId) =>
        members.find((m) => m.participantUserId === userId && m.active) ?? null,
      listMemberships: async () => members.filter((m) => m.active),
      transferLead: async () => true,
      markMembershipLeft: async () => undefined,
      markMembershipRemoved: async (_t, userId, at) => {
        removed = userId;
        members = members.map((m) =>
          m.participantUserId === userId
            ? TeamMembership.create({
                ...m.toProps(),
                status: "REMOVED",
                leftAt: at,
                version: m.version + 1,
              })
            : m,
        );
      },
      findUserTeamInChallenge: async () => null,
      hasSubmission: async () => hasSubmission,
    };
  }

  function memberships(actorId: string): MembershipRepository {
    return {
      findByOrgAndUser: async (_o, u) =>
        u === outsiderId
          ? null
          : OrgMembership.create({
              id: "m1",
              orgId,
              userId: u,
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

  function seed() {
    members = [
      TeamMembership.create({
        id: "tm1",
        orgId,
        teamId,
            participantId: "99999999-9999-4999-8999-999999999991",
            participantUserId: leadId,
            role: "LEAD",
            status: "ACTIVE",
            version: 1,
            joinedAt: now,
            leftAt: null,
            createdAt: now,
          }),
      TeamMembership.create({
        id: "tm2",
        orgId,
        teamId,
            participantId: "99999999-9999-4999-8999-999999999992",
            participantUserId: memberId,
            role: "MEMBER",
            status: "ACTIVE",
            version: 1,
            joinedAt: now,
            leftAt: null,
            createdAt: now,
          }),
    ];
    hasSubmission = false;
    removed = null;
  }

  test("lead can remove member", async () => {
    seed();
    const uc = new RemoveTeamMemberUseCase(teams(), memberships(leadId), new FakeUow(), { now: () => now });
    const result = await uc.execute({
      actorUserId: leadId,
      orgId,
      teamId,
      targetUserId: memberId,
    });
    expect(result.ok).toBe(true);
    expect(removed).toBe(memberId);
  });

  test("blocked when team has submission", async () => {
    seed();
    hasSubmission = true;
    const uc = new RemoveTeamMemberUseCase(teams(), memberships(leadId), new FakeUow(), { now: () => now });
    const result = await uc.execute({
      actorUserId: leadId,
      orgId,
      teamId,
      targetUserId: memberId,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("PRECONDITION");
  });

  test("non-lead member cannot remove", async () => {
    seed();
    const uc = new RemoveTeamMemberUseCase(teams(), memberships(memberId), new FakeUow(), { now: () => now });
    const result = await uc.execute({
      actorUserId: memberId,
      orgId,
      teamId,
      targetUserId: leadId,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("FORBIDDEN");
  });
});
