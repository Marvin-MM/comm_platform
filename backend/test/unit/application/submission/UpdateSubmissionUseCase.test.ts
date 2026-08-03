import { describe, expect, test } from "bun:test";
import { UpdateSubmissionUseCase } from "../../../../src/application/submission/UpdateSubmissionUseCase";
import type { SubmissionRepository } from "../../../../src/domain/submission/ports/SubmissionRepository";
import type { TeamRepository } from "../../../../src/domain/team/ports/TeamRepository";
import type { ChallengeRepository } from "../../../../src/domain/challenge/ports/ChallengeRepository";
import type { MembershipRepository } from "../../../../src/domain/organization/ports/MembershipRepository";
import type { AuditLogWriter } from "../../../../src/domain/audit/ports/AuditLogWriter";
import type { UnitOfWork, Transaction } from "../../../../src/domain/shared-kernel/ports/UnitOfWork";
import type { Clock } from "../../../../src/domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../../../src/domain/shared-kernel/ports/IdGenerator";
import { Submission } from "../../../../src/domain/submission/entities/Submission";
import { Challenge } from "../../../../src/domain/challenge/entities/Challenge";
import { OrgMembership } from "../../../../src/domain/organization/entities/OrgMembership";
import { TeamMembership } from "../../../../src/domain/team/entities/Team";

class FakeUow implements UnitOfWork {
  async run<T>(_ctx: unknown, work: (tx: Transaction) => Promise<T>): Promise<T> {
    return work({});
  }
  async execute<T>(_ctx: unknown, operation: (tx: Transaction) => Promise<T>): Promise<T> {
    return operation({});
  }
}

describe("UpdateSubmissionUseCase", () => {
  const now = new Date("2026-06-01T12:00:00Z");
  const orgId = "11111111-1111-4111-8111-111111111111";
  const challengeId = "22222222-2222-4222-8222-222222222222";
  const teamId = "33333333-3333-4333-8333-333333333333";
  const submissionId = "44444444-4444-4444-8444-444444444444";
  const memberId = "55555555-5555-4555-8555-555555555555";
  const adminId = "66666666-6666-4666-8666-666666666666";

  let saved: Submission;
  let auditActions: string[];

  function baseSubmission(locked = false): Submission {
    return Submission.create({
      id: submissionId,
      orgId,
      challengeId,
      teamId,
      trackId: null,
      roundId: null,
      title: "Original",
      summary: null,
      techStack: ["ts"],
      repoUrl: null,
      deckUrl: null,
      demoVideoUrl: null,
      status: locked ? "LOCKED" : "DRAFT",
      version: 1,
      currentRevisionNumber: 0,
      locked,
      submittedAt: locked ? now : null,
      lockedAt: locked ? now : null,
      reopenedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  function challenge(open: boolean): Challenge {
    const starts = new Date(now.getTime() - 3600_000);
    const deadline = open
      ? new Date(now.getTime() + 3600_000)
      : new Date(now.getTime() - 60_000);
    return Challenge.create({
      id: challengeId,
      orgId,
      title: "C",
      slug: "c",
      description: "d",
          administrativeStatus: "PUBLISHED",
          timezone: "UTC",
          registrationMode: "OPEN",
          registrationApprovalRequired: false,
          scheduleVersion: 1,
          registrationOpensAt: new Date(starts.getTime() - 86_400_000),
          registrationClosesAt: starts,
          teamFormationOpensAt: null,
          teamFormationClosesAt: null,
          publishedAt: now,
          cancelledAt: null,
          archivedAt: null,
      visibility: "PUBLIC",
      startsAt: starts,
      endsAt: new Date(now.getTime() + 86_400_000),
      submissionDeadline: deadline,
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

  function uc(opts: {
    actorRole: "MEMBER" | "ADMIN";
    openWindow: boolean;
    locked?: boolean;
    isTeamMember?: boolean;
  }) {
    saved = baseSubmission(opts.locked ?? false);
    auditActions = [];

    const submissions: SubmissionRepository = {
      findById: async () => saved,
      save: async (s) => {
        saved = s;
      },
      saveRevision: async () => undefined,
      findRevision: async () => null,
      findByTeam: async () => null,
      listByChallenge: async () => ({ items: [], nextCursor: null }),
      countAssets: async () => 0,
      findAsset: async () => null,
      saveAsset: async () => undefined,
      trySaveAssetWithinLimit: async () => false,
      deleteAsset: async () => undefined,
      listAssets: async () => [],
    };

    const teams: TeamRepository = {
      findById: async () => null,
      save: async () => undefined,
      updateIfVersion: async () => true,
      listByChallenge: async () => ({ items: [], nextCursor: null }),
      countMembers: async () => 1,
      tryAddMember: async () => true,
      findMembership: async (_t, userId) =>
        opts.isTeamMember !== false && userId === memberId
          ? TeamMembership.create({
              id: "tm1",
              orgId,
              teamId,
              participantId: "participant-1",
              participantUserId: memberId,
              role: "MEMBER",
              createdAt: now,
          })
          : null,
      listMemberships: async () => [],
      transferLead: async () => true,
      markMembershipLeft: async () => undefined,
      markMembershipRemoved: async () => undefined,
      findUserTeamInChallenge: async () => null,
      hasSubmission: async () => true,
    };

    const challenges: ChallengeRepository = {
      findById: async () => challenge(opts.openWindow),
      findByIdForUpdate: async () => challenge(opts.openWindow),
      findByIdGlobal: async () => null,
    findManyByIdsGlobal: async () => [],
      findBySlug: async () => null,
      save: async () => undefined,
      updateIfVersion: async () => true,
      list: async () => ({ items: [], nextCursor: null }),
    };

    const memberships: MembershipRepository = {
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

    const audit: AuditLogWriter = {
      append: async (entry) => {
        auditActions.push(entry.action);
      },
      listForOrg: async () => ({ items: [], nextCursor: null }),
      listPlatform: async () => ({ items: [], nextCursor: null }),
    };

    const clock: Clock = { now: () => now };
    const ids: IdGenerator = { generate: () => "audit-1" };

    return {
      actorId: opts.actorRole === "ADMIN" ? adminId : memberId,
      useCase: new UpdateSubmissionUseCase(
        submissions,
        teams,
        challenges,
        memberships,
        audit,
        new FakeUow(),
        clock,
        ids,
      ),
    };
  }

  test("team member can update while window open", async () => {
    const { actorId, useCase } = uc({
      actorRole: "MEMBER",
      openWindow: true,
      isTeamMember: true,
    });
    const result = await useCase.execute({
      actorUserId: actorId,
      orgId,
      submissionId,
      title: "Updated title",
    });
    expect(result.ok).toBe(true);
    expect(saved.title).toBe("Updated title");
    expect(auditActions).toEqual([]);
  });

  test("member cannot update after deadline without override", async () => {
    const { actorId, useCase } = uc({
      actorRole: "MEMBER",
      openWindow: false,
      isTeamMember: true,
    });
    const result = await useCase.execute({
      actorUserId: actorId,
      orgId,
      submissionId,
      title: "Too late",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("PRECONDITION");
  });

  test("admin override after deadline is audited", async () => {
    const { actorId, useCase } = uc({
      actorRole: "ADMIN",
      openWindow: false,
    });
    const result = await useCase.execute({
      actorUserId: actorId,
      orgId,
      submissionId,
      title: "Admin fix",
      adminOverride: true,
    });
    expect(result.ok).toBe(true);
    expect(saved.title).toBe("Admin fix");
    expect(auditActions).toContain("SUBMISSION_ADMIN_OVERRIDE_EDIT");
  });

  test("non-admin cannot use adminOverride", async () => {
    const { actorId, useCase } = uc({
      actorRole: "MEMBER",
      openWindow: false,
      isTeamMember: true,
    });
    const result = await useCase.execute({
      actorUserId: actorId,
      orgId,
      submissionId,
      title: "Nope",
      adminOverride: true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("FORBIDDEN");
  });
});
