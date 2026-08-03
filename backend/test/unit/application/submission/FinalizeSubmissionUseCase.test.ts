import { describe, expect, test } from "bun:test";
import { FinalizeSubmissionUseCase } from "../../../../src/application/submission/FinalizeSubmissionUseCase";
import type { SubmissionRepository } from "../../../../src/domain/submission/ports/SubmissionRepository";
import type { TeamRepository } from "../../../../src/domain/team/ports/TeamRepository";
import type { ChallengeRepository } from "../../../../src/domain/challenge/ports/ChallengeRepository";
import type { ParticipationRepository } from "../../../../src/domain/participation/ports/ParticipationRepository";
import type { MembershipRepository } from "../../../../src/domain/organization/ports/MembershipRepository";
import type { EventPublisher } from "../../../../src/domain/shared-kernel/ports/EventPublisher";
import type { UnitOfWork, Transaction } from "../../../../src/domain/shared-kernel/ports/UnitOfWork";
import type { Clock } from "../../../../src/domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../../../src/domain/shared-kernel/ports/IdGenerator";
import { Submission } from "../../../../src/domain/submission/entities/Submission";
import { Challenge } from "../../../../src/domain/challenge/entities/Challenge";
import { TeamMembership } from "../../../../src/domain/team/entities/Team";
import { ChallengeParticipant } from "../../../../src/domain/participation/entities/ChallengeParticipant";

class FakeUow implements UnitOfWork {
  async run<T>(_ctx: unknown, work: (tx: Transaction) => Promise<T>): Promise<T> {
    return work({});
  }
  async execute<T>(_ctx: unknown, operation: (tx: Transaction) => Promise<T>): Promise<T> {
    return operation({});
  }
}

describe("FinalizeSubmissionUseCase", () => {
  const now = new Date("2026-06-01T12:00:00Z");
  const orgId = "11111111-1111-4111-8111-111111111111";
  const challengeId = "22222222-2222-4222-8222-222222222222";
  const teamId = "33333333-3333-4333-8333-333333333333";
  const submissionId = "44444444-4444-4444-8444-444444444444";
  const userId = "55555555-5555-4555-8555-555555555555";
  const memberships: MembershipRepository = {
    findByOrgAndUser: async () => null,
    findActiveByUser: async () => [],
    listByOrg: async () => ({ items: [], nextCursor: null }),
    save: async () => undefined,
    countActiveOwners: async () => 1,
    countActiveByRole: async () => 0,
  };

  test("finalizes an open draft and rejects a draft after the deadline", async () => {
    let saved: Submission = Submission.create({
      id: submissionId,
      orgId,
      challengeId,
      teamId,
      trackId: null,
      roundId: null,
      title: "My Project",
      summary: "s",
      techStack: ["ts"],
      repoUrl: null,
      deckUrl: null,
      demoVideoUrl: null,
      status: "DRAFT",
      version: 1,
      currentRevisionNumber: 0,
      locked: false,
      submittedAt: null,
      lockedAt: null,
      reopenedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    let revisionSaved = false;
    const events: string[] = [];

    const submissions: SubmissionRepository = {
      findById: async () => saved,
      save: async (s) => {
        saved = s;
      },
      saveRevision: async () => {
        revisionSaved = true;
      },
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
      findMembership: async () =>
        TeamMembership.create({
          id: "tm1",
          orgId,
          teamId,
          participantId: "participant-1",
          participantUserId: userId,
          role: "LEAD",
          createdAt: now,
        }),
      listMemberships: async () => [
        TeamMembership.create({
          id: "tm1",
          orgId,
          teamId,
          participantId: "participant-1",
          participantUserId: userId,
          role: "LEAD",
          createdAt: now,
        }),
      ],
      transferLead: async () => true,
      markMembershipLeft: async () => undefined,
      markMembershipRemoved: async () => undefined,
      findUserTeamInChallenge: async () => null,
      hasSubmission: async () => true,
    };

    const challenges: ChallengeRepository = {
      findById: async () =>
        Challenge.create({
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
          registrationOpensAt: null,
          registrationClosesAt: null,
          teamFormationOpensAt: null,
          teamFormationClosesAt: null,
          publishedAt: now,
          cancelledAt: null,
          archivedAt: null,
          visibility: "PUBLIC",
          startsAt: new Date(now.getTime() - 3600_000),
          endsAt: new Date(now.getTime() + 86_400_000),
          submissionDeadline: new Date(now.getTime() + 3600_000),
          tags: [],
          allowMultipleTeams: false,
          resultsPublic: false,
          submissionsPublic: false,
          maxTeamSize: 5,
          version: 1,
          createdAt: now,
          updatedAt: now,
        }),
      findByIdForUpdate: async () => null,
      findByIdGlobal: async () => null,
    findManyByIdsGlobal: async () => [],
      findBySlug: async () => null,
      save: async () => undefined,
      updateIfVersion: async () => true,
      list: async () => ({ items: [], nextCursor: null }),
    };

    const participation: ParticipationRepository = {
      findRegistration: async () => null,
      findRegistrationById: async () => null,
      saveRegistration: async () => undefined,
      listRegistrationsForUser: async () => [],
      listRegistrationsForChallenge: async () => [],
      findParticipant: async () =>
        ChallengeParticipant.create({
          id: "p1",
          orgId,
          challengeId,
          userId,
          registrationId: "r1",
          status: "ACTIVE",
          joinedAt: now,
          disqualifiedAt: null,
          disqualificationReason: null,
          version: 1,
          createdAt: now,
          updatedAt: now,
        }),
      saveParticipant: async () => undefined,
      listParticipants: async () => [],
    };

    const eventsPub: EventPublisher = {
      publish: async (e) => {
        events.push(e.type);
      },
      publishMany: async (list) => {
        for (const e of list) events.push(e.type);
      },
    };

    const uc = new FinalizeSubmissionUseCase(
      submissions,
      teams,
      challenges,
      participation,
      memberships,
      eventsPub,
      new FakeUow(),
      { now: () => now } satisfies Clock,
      { generate: () => "rev-1" } satisfies IdGenerator,
    );

    const result = await uc.execute({
      actorUserId: userId,
      orgId,
      submissionId,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.revisionNumber).toBe(1);
      expect(result.value.status).toBe("SUBMITTED");
    }
    expect(revisionSaved).toBe(true);
    expect(saved.locked).toBe(true);
    expect(saved.status).toBe("SUBMITTED");
    expect(events).toContain("submission.finalized");

    saved = Submission.create({
      id: submissionId,
      orgId,
      challengeId,
      teamId,
      trackId: null,
      roundId: null,
      title: "Late Project",
      summary: "s",
      techStack: ["ts"],
      repoUrl: null,
      deckUrl: null,
      demoVideoUrl: null,
      status: "DRAFT",
      version: 1,
      currentRevisionNumber: 0,
      locked: false,
      submittedAt: null,
      lockedAt: null,
      reopenedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    revisionSaved = false;
    const lateUseCase = new FinalizeSubmissionUseCase(
      submissions,
      teams,
      challenges,
      participation,
      memberships,
      eventsPub,
      new FakeUow(),
      { now: () => new Date(now.getTime() + 2 * 3600_000) } satisfies Clock,
      { generate: () => "late-revision" } satisfies IdGenerator,
    );

    const lateResult = await lateUseCase.execute({
      actorUserId: userId,
      orgId,
      submissionId,
    });

    expect(lateResult.ok).toBe(false);
    if (!lateResult.ok) {
      expect(lateResult.error.details?.code).toBe("SUBMISSION_WINDOW_CLOSED");
    }
    expect(revisionSaved).toBe(false);
  });

  test("rejects when media still pending", async () => {
    const saved = Submission.create({
      id: submissionId,
      orgId,
      challengeId,
      teamId,
      trackId: null,
      roundId: null,
      title: "My Project",
      summary: null,
      techStack: [],
      repoUrl: null,
      deckUrl: null,
      demoVideoUrl: null,
      status: "DRAFT",
      version: 1,
      currentRevisionNumber: 0,
      locked: false,
      submittedAt: null,
      lockedAt: null,
      reopenedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    const submissions: SubmissionRepository = {
      findById: async () => saved,
      save: async () => undefined,
      saveRevision: async () => undefined,
      findRevision: async () => null,
      findByTeam: async () => null,
      listByChallenge: async () => ({ items: [], nextCursor: null }),
      countAssets: async () => 1,
      findAsset: async () => null,
      saveAsset: async () => undefined,
      trySaveAssetWithinLimit: async () => false,
      deleteAsset: async () => undefined,
      listAssets: async () => [
        {
          id: "a1",
          orgId,
          submissionId,
          status: "PENDING",
          sortOrder: 0,
          publicId: null,
          secureUrl: null,
          toProps: () => ({}) as never,
          withReady: () => null as never,
          withFailed: () => null as never,
        } as never,
      ],
    };

    const teams: TeamRepository = {
      findById: async () => null,
      save: async () => undefined,
      updateIfVersion: async () => true,
      listByChallenge: async () => ({ items: [], nextCursor: null }),
      countMembers: async () => 1,
      tryAddMember: async () => true,
      findMembership: async () =>
        TeamMembership.create({
          id: "tm1",
          orgId,
          teamId,
          participantId: "participant-1",
          participantUserId: userId,
          role: "MEMBER",
          createdAt: now,
        }),
      listMemberships: async () => [],
      transferLead: async () => true,
      markMembershipLeft: async () => undefined,
      markMembershipRemoved: async () => undefined,
      findUserTeamInChallenge: async () => null,
      hasSubmission: async () => true,
    };

    const challenges: ChallengeRepository = {
      findById: async () =>
        Challenge.create({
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
          registrationOpensAt: null,
          registrationClosesAt: null,
          teamFormationOpensAt: null,
          teamFormationClosesAt: null,
          publishedAt: now,
          cancelledAt: null,
          archivedAt: null,
          visibility: "PUBLIC",
          startsAt: new Date(now.getTime() - 3600_000),
          endsAt: new Date(now.getTime() + 86_400_000),
          submissionDeadline: new Date(now.getTime() + 3600_000),
          tags: [],
          allowMultipleTeams: false,
          resultsPublic: false,
          submissionsPublic: false,
          maxTeamSize: 5,
          version: 1,
          createdAt: now,
          updatedAt: now,
        }),
      findByIdForUpdate: async () => null,
      findByIdGlobal: async () => null,
    findManyByIdsGlobal: async () => [],
      findBySlug: async () => null,
      save: async () => undefined,
      updateIfVersion: async () => true,
      list: async () => ({ items: [], nextCursor: null }),
    };

    const participation: ParticipationRepository = {
      findRegistration: async () => null,
      findRegistrationById: async () => null,
      saveRegistration: async () => undefined,
      listRegistrationsForUser: async () => [],
      listRegistrationsForChallenge: async () => [],
      findParticipant: async () =>
        ChallengeParticipant.create({
          id: "p1",
          orgId,
          challengeId,
          userId,
          registrationId: "r1",
          status: "ACTIVE",
          joinedAt: now,
          disqualifiedAt: null,
          disqualificationReason: null,
          version: 1,
          createdAt: now,
          updatedAt: now,
        }),
      saveParticipant: async () => undefined,
      listParticipants: async () => [],
    };

    const uc = new FinalizeSubmissionUseCase(
      submissions,
      teams,
      challenges,
      participation,
      memberships,
      {
        publish: async () => undefined,
        publishMany: async () => undefined,
      },
      new FakeUow(),
      { now: () => now },
      { generate: () => "x" },
    );

    const result = await uc.execute({
      actorUserId: userId,
      orgId,
      submissionId,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("PRECONDITION");
  });
});
