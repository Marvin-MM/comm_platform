import { describe, expect, test } from "bun:test";
import {
  CreateChallengeTrackUseCase,
  DeleteChallengeTrackUseCase,
} from "../../../../src/application/challenge/ManageChallengeTrackUseCase";
import type { ChallengeTrackRepository } from "../../../../src/domain/challenge/ports/ChallengeTrackRepository";
import type { ChallengeRepository } from "../../../../src/domain/challenge/ports/ChallengeRepository";
import type { MembershipRepository } from "../../../../src/domain/organization/ports/MembershipRepository";
import type { UnitOfWork, Transaction } from "../../../../src/domain/shared-kernel/ports/UnitOfWork";
import type { Clock } from "../../../../src/domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../../../src/domain/shared-kernel/ports/IdGenerator";
import { ChallengeTrack } from "../../../../src/domain/challenge/entities/ChallengeTrack";
import { Challenge } from "../../../../src/domain/challenge/entities/Challenge";
import type { ChallengeAdminStatus } from "../../../../src/domain/challenge/entities/ChallengePhase";
import { OrgMembership } from "../../../../src/domain/organization/entities/OrgMembership";

class FakeUow implements UnitOfWork {
  async run<T>(_ctx: unknown, work: (tx: Transaction) => Promise<T>): Promise<T> {
    return work({});
  }
  async execute<T>(_ctx: unknown, operation: (tx: Transaction) => Promise<T>): Promise<T> {
    return operation({});
  }
}

describe("ManageChallengeTrackUseCase", () => {
  const now = new Date("2026-06-01T12:00:00Z");
  const orgId = "11111111-1111-4111-8111-111111111111";
  const challengeId = "22222222-2222-4222-8222-222222222222";
  const adminId = "66666666-6666-4666-8666-666666666666";
  const memberId = "55555555-5555-4555-8555-555555555555";

  const tracks = new Map<string, ChallengeTrack>();

  function trackRepo(): ChallengeTrackRepository {
    return {
      save: async (t) => {
        tracks.set(t.id, t);
      },
      findById: async (_o, id) => tracks.get(id) ?? null,
      listByChallenge: async () => [...tracks.values()],
      delete: async (_o, id) => {
        tracks.delete(id);
      },
    };
  }

  function challengeEntity(status: ChallengeAdminStatus) {
    const future = new Date(now.getTime() + 86_400_000);
    return Challenge.create({
      id: challengeId,
      orgId,
      title: "C",
      slug: "c",
      description: "d",
      administrativeStatus: status,
      timezone: "UTC",
      registrationMode: "OPEN",
      registrationApprovalRequired: false,
      scheduleVersion: 1,
      visibility: "PUBLIC",
      startsAt: status === "PUBLISHED" ? future : null,
      endsAt: status === "PUBLISHED" ? future : null,
      submissionDeadline: status === "PUBLISHED" ? future : null,
      registrationOpensAt: status === "PUBLISHED" ? future : null,
      registrationClosesAt: status === "PUBLISHED" ? future : null,
      teamFormationOpensAt: null,
      teamFormationClosesAt: null,
      publishedAt: null,
      cancelledAt: null,
      archivedAt: null,
      tags: [],
      allowMultipleTeams: false,
      resultsPublic: false,
      submissionsPublic: false,
      maxTeamSize: 5,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
  }

  function challenge(status: ChallengeAdminStatus): ChallengeRepository {
    return {
      findById: async () => challengeEntity(status),
      findByIdForUpdate: async () => challengeEntity(status),
      // keep rest of methods below
      findByIdGlobal: async () => challengeEntity(status),
    findManyByIdsGlobal: async () => [],
      findBySlug: async () => null,
      save: async () => undefined,
      updateIfVersion: async () => true,
      list: async () => ({ items: [], nextCursor: null }),
    };
  }

  function memberships(): MembershipRepository {
    return {
      findByOrgAndUser: async (_o, u) =>
        OrgMembership.create({
          id: "m1",
          orgId,
          userId: u,
          role: u === adminId ? "OWNER" : "MEMBER",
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

  const clock: Clock = { now: () => now };
  const ids: IdGenerator = { generate: () => "track-1" };

  test("admin can create track in DRAFT", async () => {
    tracks.clear();
    const uc = new CreateChallengeTrackUseCase(
      trackRepo(),
      challenge("DRAFT"),
      memberships(),
      new FakeUow(),
      clock,
      ids,
    );
    const result = await uc.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
      name: "AI Track",
    });
    expect(result.ok).toBe(true);
    expect(tracks.size).toBe(1);
  });

  test("member cannot create track", async () => {
    tracks.clear();
    const uc = new CreateChallengeTrackUseCase(
      trackRepo(),
      challenge("DRAFT"),
      memberships(),
      new FakeUow(),
      clock,
      ids,
    );
    const result = await uc.execute({
      actorUserId: memberId,
      orgId,
      challengeId,
      name: "Nope",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("FORBIDDEN");
  });

  test("cannot create track when challenge is ARCHIVED", async () => {
    tracks.clear();
    const uc = new CreateChallengeTrackUseCase(
      trackRepo(),
      challenge("ARCHIVED"),
      memberships(),
      new FakeUow(),
      clock,
      ids,
    );
    const result = await uc.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
      name: "Late",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("PRECONDITION");
  });

  test("admin can delete track", async () => {
    tracks.clear();
    tracks.set(
      "track-1",
      ChallengeTrack.create({
        id: "track-1",
        orgId,
        challengeId,
        name: "T",
        description: null,
        createdAt: now,
        updatedAt: now,
      }),
    );
    const uc = new DeleteChallengeTrackUseCase(
      trackRepo(),
      challenge("PUBLISHED"),
      memberships(),
      new FakeUow(),
      clock,
    );
    const result = await uc.execute({
      actorUserId: adminId,
      orgId,
      trackId: "track-1",
    });
    expect(result.ok).toBe(true);
    expect(tracks.size).toBe(0);
  });
});
