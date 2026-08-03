import { describe, expect, test } from "bun:test";
import { SetTeamRosterLockUseCase } from "../../../../src/application/team/SetTeamRosterLockUseCase";
import type { AuditLogWriter } from "../../../../src/domain/audit/ports/AuditLogWriter";
import { OrgMembership } from "../../../../src/domain/organization/entities/OrgMembership";
import type { MembershipRepository } from "../../../../src/domain/organization/ports/MembershipRepository";
import type { EventPublisher } from "../../../../src/domain/shared-kernel/ports/EventPublisher";
import type {
  Transaction,
  UnitOfWork,
} from "../../../../src/domain/shared-kernel/ports/UnitOfWork";
import { Team } from "../../../../src/domain/team/entities/Team";
import type { TeamRepository } from "../../../../src/domain/team/ports/TeamRepository";

class FakeUow implements UnitOfWork {
  run<T>(_ctx: unknown, work: (tx: Transaction) => Promise<T>): Promise<T> {
    return work({});
  }
  execute<T>(_ctx: unknown, work: (tx: Transaction) => Promise<T>): Promise<T> {
    return work({});
  }
}

describe("SetTeamRosterLockUseCase", () => {
  const now = new Date("2026-07-30T08:00:00Z");
  const orgId = "11111111-1111-4111-8111-111111111111";
  const teamId = "22222222-2222-4222-8222-222222222222";
  const actorUserId = "33333333-3333-4333-8333-333333333333";

  test("locks with optimistic version, audit, and outbox event", async () => {
    let team = makeTeam();
    const auditActions: string[] = [];
    const events: string[] = [];
    const useCase = new SetTeamRosterLockUseCase(
      teamRepository(
        () => team,
        async (next, expectedVersion) => {
          if (team.version !== expectedVersion) return false;
          team = next;
          return true;
        },
      ),
      memberships("OWNER"),
      auditWriter(auditActions),
      eventPublisher(events),
      new FakeUow(),
      { now: () => now },
      { generate: () => "44444444-4444-4444-8444-444444444444" },
    );

    const result = await useCase.execute({
      actorUserId,
      orgId,
      teamId,
      locked: true,
      expectedVersion: 1,
      reason: "Submission roster freeze",
    });

    expect(result.ok).toBe(true);
    expect(team.status).toBe("LOCKED");
    expect(team.version).toBe(2);
    expect(auditActions).toEqual(["TEAM_ROSTER_LOCKED"]);
    expect(events).toEqual(["team.roster.locked"]);
  });

  test("rejects stale versions and non-admin callers", async () => {
    const team = makeTeam();
    const create = (role: "OWNER" | "STAFF") =>
      new SetTeamRosterLockUseCase(
        teamRepository(() => team, async () => false),
        memberships(role),
        auditWriter([]),
        eventPublisher([]),
        new FakeUow(),
        { now: () => now },
        { generate: () => "44444444-4444-4444-8444-444444444444" },
      );

    const stale = await create("OWNER").execute({
      actorUserId,
      orgId,
      teamId,
      locked: true,
      expectedVersion: 9,
      reason: "Freeze",
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.details?.code).toBe("VERSION_CONFLICT");

    const forbidden = await create("STAFF").execute({
      actorUserId,
      orgId,
      teamId,
      locked: true,
      expectedVersion: 1,
      reason: "Freeze",
    });
    expect(forbidden.ok).toBe(false);
    if (!forbidden.ok) expect(forbidden.error.code).toBe("FORBIDDEN");
  });

  function makeTeam(): Team {
    return Team.create({
      id: teamId,
      orgId,
      challengeId: "55555555-5555-4555-8555-555555555555",
      name: "Team",
      publicVisible: false,
      maxMembers: 5,
      leadParticipantId: "66666666-6666-4666-8666-666666666666",
      status: "ACTIVE",
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
  }

  function teamRepository(
    get: () => Team,
    update: (team: Team, expectedVersion: number) => Promise<boolean>,
  ): TeamRepository {
    return {
      findById: async () => get(),
      save: async () => undefined,
      updateIfVersion: update,
      listByChallenge: async () => ({ items: [], nextCursor: null }),
      countMembers: async () => 1,
      tryAddMember: async () => false,
      findMembership: async () => null,
      listMemberships: async () => [],
      transferLead: async () => false,
      markMembershipLeft: async () => undefined,
      markMembershipRemoved: async () => undefined,
      findUserTeamInChallenge: async () => null,
      hasSubmission: async () => false,
    };
  }

  function memberships(role: "OWNER" | "STAFF"): MembershipRepository {
    return {
      findByOrgAndUser: async () =>
        OrgMembership.create({
          id: "77777777-7777-4777-8777-777777777777",
          orgId,
          userId: actorUserId,
          role,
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

  function auditWriter(actions: string[]): AuditLogWriter {
    return {
      append: async (entry) => {
        actions.push(entry.action);
      },
      listForOrg: async () => ({ items: [], nextCursor: null }),
      listPlatform: async () => ({ items: [], nextCursor: null }),
    };
  }

  function eventPublisher(events: string[]): EventPublisher {
    return {
      publish: async (event) => {
        events.push(event.type);
      },
      publishMany: async (items) => {
        events.push(...items.map((event) => event.type));
      },
    };
  }
});
