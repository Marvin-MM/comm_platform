import { describe, expect, test } from "bun:test";
import { DefineRubricUseCase } from "../../../../src/application/judging/DefineRubricUseCase";
import type { RubricRepository } from "../../../../src/domain/judging/ports/JudgingPorts";
import type { MembershipRepository } from "../../../../src/domain/organization/ports/MembershipRepository";
import type { ChallengeRepository } from "../../../../src/domain/challenge/ports/ChallengeRepository";
import type { ChallengeRoundRepository } from "../../../../src/domain/challenge/ports/ChallengeRoundRepository";
import type { AuditLogWriter } from "../../../../src/domain/audit/ports/AuditLogWriter";
import { ChallengeRound } from "../../../../src/domain/challenge/entities/ChallengeRound";
import type { UnitOfWork, Transaction } from "../../../../src/domain/shared-kernel/ports/UnitOfWork";
import type { Clock } from "../../../../src/domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../../../src/domain/shared-kernel/ports/IdGenerator";
import { OrgMembership } from "../../../../src/domain/organization/entities/OrgMembership";
import { Challenge } from "../../../../src/domain/challenge/entities/Challenge";
import { Rubric, RubricCriterion } from "../../../../src/domain/judging/entities/Judging";

class FakeUow implements UnitOfWork {
  async run<T>(_ctx: unknown, work: (tx: Transaction) => Promise<T>): Promise<T> {
    return work({});
  }
  async execute<T>(_ctx: unknown, operation: (tx: Transaction) => Promise<T>): Promise<T> {
    return operation({});
  }
}

class FakeClock implements Clock {
  constructor(private readonly d: Date) {}
  now(): Date {
    return this.d;
  }
}

class FakeIds implements IdGenerator {
  private n = 0;
  generate(): string {
    this.n += 1;
    return `id-${this.n}`;
  }
}

describe("DefineRubricUseCase", () => {
  const now = new Date("2026-03-01T12:00:00Z");
  const orgId = "org-1";
  const challengeId = "ch-1";
  const adminId = "admin-1";

  function memberships(role: "OWNER" | "MEMBER" = "OWNER"): MembershipRepository {
    return {
      findByOrgAndUser: async (o, u) =>
        o === orgId && u === adminId
          ? OrgMembership.create({
              id: "m1",
              orgId,
              userId: adminId,
              role,
              active: true,
              createdAt: now,
              updatedAt: now,
            })
          : null,
      findActiveByUser: async () => [],
      listByOrg: async () => ({ items: [], nextCursor: null }),
      save: async () => undefined,
      countActiveOwners: async () => 1,
      countActiveByRole: async () => 1,
    };
  }

  function challenges(): ChallengeRepository {
    return {
      findById: async () =>
        Challenge.create({
          id: challengeId,
          orgId,
          title: "T",
          slug: "t",
          description: "d",
          administrativeStatus: "DRAFT",
          timezone: "UTC",
          registrationMode: "OPEN",
          registrationApprovalRequired: false,
          scheduleVersion: 1,
          registrationOpensAt: null,
          registrationClosesAt: null,
          teamFormationOpensAt: null,
          teamFormationClosesAt: null,
          publishedAt: null,
          cancelledAt: null,
          archivedAt: null,
          visibility: "PUBLIC",
          startsAt: now,
          endsAt: now,
          submissionDeadline: now,
          tags: [],
          allowMultipleTeams: false,
          resultsPublic: false,
          submissionsPublic: false,
          maxTeamSize: 5,
          version: 1,
          createdAt: now,
          updatedAt: now,
        }),
      findByIdForUpdate: async () =>
        Challenge.create({
          id: challengeId,
          orgId,
          title: "T",
          slug: "t",
          description: "d",
          administrativeStatus: "DRAFT",
          timezone: "UTC",
          registrationMode: "OPEN",
          registrationApprovalRequired: false,
          scheduleVersion: 1,
          registrationOpensAt: null,
          registrationClosesAt: null,
          teamFormationOpensAt: null,
          teamFormationClosesAt: null,
          publishedAt: null,
          cancelledAt: null,
          archivedAt: null,
          visibility: "PUBLIC",
          startsAt: now,
          endsAt: now,
          submissionDeadline: now,
          tags: [],
          allowMultipleTeams: false,
          resultsPublic: false,
          submissionsPublic: false,
          maxTeamSize: 5,
          version: 1,
          createdAt: now,
          updatedAt: now,
        }),
      findByIdGlobal: async () => null,
    findManyByIdsGlobal: async () => [],
      findBySlug: async () => null,
      save: async () => undefined,
      updateIfVersion: async () => true,
      list: async () => ({ items: [], nextCursor: null }),
    };
  }

  function rubrics(): RubricRepository & { saved: Rubric[]; criteria: RubricCriterion[] } {
    const store = { saved: [] as Rubric[], criteria: [] as RubricCriterion[] };
    const repo: RubricRepository & typeof store = {
      ...store,
      findByChallenge: async () => null,
      findById: async () => null,
      findDraftByRound: async () => null,
      nextVersionNumber: async () => 1,
      save: async (r) => {
        store.saved.push(r);
      },
      replaceCriteria: async (_o, _id, c) => {
        store.criteria = [...c];
      },
      listCriteria: async () => store.criteria,
      activateVersion: async () => true,
    };
    return repo;
  }

  function rounds(): ChallengeRoundRepository {
    const round = ChallengeRound.create({
      id: "round-1",
      orgId,
      challengeId,
      sequence: 1,
      name: "Main",
      submissionOpensAt: null,
      submissionClosesAt: null,
      judgingOpensAt: null,
      judgingClosesAt: null,
      plannedResultsAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    return {
      save: async () => undefined,
      listByChallenge: async () => [round],
      findPrimary: async () => round,
      findById: async () => round,
      updateIfVersion: async () => true,
      deleteIfVersion: async () => true,
    };
  }

  function audit(): AuditLogWriter {
    return {
      append: async () => undefined,
      listForOrg: async () => ({ items: [], nextCursor: null }),
      listPlatform: async () => ({ items: [], nextCursor: null }),
    };
  }

  test("rejects unauthenticated", async () => {
    const uc = new DefineRubricUseCase(
      rubrics(),
      memberships(),
      challenges(),
      rounds(),
      audit(),
      new FakeUow(),
      new FakeClock(now),
      new FakeIds(),
    );
    const r = await uc.execute({
      actorUserId: null,
      orgId,
      challengeId,
      name: "R",
      criteria: [{ name: "C", maxScore: 10 }],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("UNAUTHORIZED");
  });

  test("rejects empty criteria", async () => {
    const uc = new DefineRubricUseCase(
      rubrics(),
      memberships(),
      challenges(),
      rounds(),
      audit(),
      new FakeUow(),
      new FakeClock(now),
      new FakeIds(),
    );
    const r = await uc.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
      name: "R",
      criteria: [],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("VALIDATION");
  });

  test("rejects non-admin member", async () => {
    const uc = new DefineRubricUseCase(
      rubrics(),
      memberships("MEMBER"),
      challenges(),
      rounds(),
      audit(),
      new FakeUow(),
      new FakeClock(now),
      new FakeIds(),
    );
    const r = await uc.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
      name: "R",
      criteria: [{ name: "C", maxScore: 10 }],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("FORBIDDEN");
  });

  test("happy path creates rubric and criteria", async () => {
    const repo = rubrics();
    const uc = new DefineRubricUseCase(
      repo,
      memberships("OWNER"),
      challenges(),
      rounds(),
      audit(),
      new FakeUow(),
      new FakeClock(now),
      new FakeIds(),
    );
    const r = await uc.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
      name: "Main Rubric",
      criteria: [
        { name: "Impact", maxScore: 10, weight: 2 },
        { name: "Polish", maxScore: 5 },
      ],
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.criterionIds.length).toBe(2);
      expect(repo.saved.length).toBe(1);
      const criteria = await repo.listCriteria(r.value.rubricId);
      expect(criteria.length).toBe(2);
      expect(criteria[0]!.weight).toBe(2);
      expect(criteria[1]!.weight).toBe(1);
    }
  });
});
