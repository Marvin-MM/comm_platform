import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";
import { Email } from "../../src/domain/identity/value-objects/Email";
import { User } from "../../src/domain/identity/entities/User";
import { Org } from "../../src/domain/organization/entities/Org";
import { OrgMembership } from "../../src/domain/organization/entities/OrgMembership";
import { Challenge } from "../../src/domain/challenge/entities/Challenge";
import { ChallengeParticipant } from "../../src/domain/participation/entities/ChallengeParticipant";
import { ChallengeRegistration } from "../../src/domain/participation/entities/ChallengeRegistration";
import { Team, TeamMembership } from "../../src/domain/team/entities/Team";
import { Submission } from "../../src/domain/submission/entities/Submission";
import { ChallengeRound } from "../../src/domain/challenge/entities/ChallengeRound";

/**
 * Concurrent score upserts for the same (submission, criterion, judge)
 * must not create duplicate score rows.
 */
describe("concurrent score upsert", () => {
  let container: AppContainer;
  let orgId = "";
  let challengeId = "";
  let submissionId = "";
  let criterionId = "";
  let rubricId = "";
  let scorecardId = "";
  let ownerId = "";
  let judgeId = "";
  let conflictJudgeId = "";
  let noConflictJudgeId = "";

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
    const now = container.clock.now();
    ownerId = container.idGenerator.generate();
    judgeId = container.idGenerator.generate();
    conflictJudgeId = container.idGenerator.generate();
    noConflictJudgeId = container.idGenerator.generate();
    orgId = container.idGenerator.generate();
    challengeId = container.idGenerator.generate();
    const teamId = container.idGenerator.generate();
    submissionId = container.idGenerator.generate();
    const registrationId = container.idGenerator.generate();
    const participantId = container.idGenerator.generate();

    await withMigrationOwnerTransaction(
      async (tx) => {
        for (const [id, email] of [
          [ownerId, `owner-score-${Date.now()}@example.com`],
          [judgeId, `judge-score-${Date.now()}@example.com`],
          [conflictJudgeId, `judge-conflict-${Date.now()}@example.com`],
          [noConflictJudgeId, `judge-no-conflict-${Date.now()}@example.com`],
        ] as const) {
          await container.userRepository.save(
            User.create({
              id,
              email: Email.fromTrusted(email),
              passwordHash: null,
              displayName: email,
              bio: null,
              skills: [],
              avatarUrl: null,
              linkedInUrl: null,
              githubUrl: null,
              twitterUrl: null,
              emailVerifiedAt: now,
              isSuperadmin: false,
              createdAt: now,
              updatedAt: now,
            }),
            tx,
          );
        }

        await container.orgRepository.save(
          Org.create({
            id: orgId,
            name: "Score Org",
            slug: `score-org-${Date.now()}`,
            description: null,
            logoUrl: null,
            status: "ACTIVE",
            visibility: "PUBLIC",
            createdByUserId: ownerId,
            activationReason: null,
            suspendedAt: null,
            suspensionReason: null,
            closedAt: null,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );

        const membershipsSeed: Array<{ userId: string; role: "OWNER" | "MEMBER" }> = [
          { userId: ownerId, role: "OWNER" },
        ];
        for (const m of membershipsSeed) {
          await container.membershipRepository.save(
            OrgMembership.create({
              id: container.idGenerator.generate(),
              orgId,
              userId: m.userId,
              role: m.role,
              active: true,
              createdAt: now,
              updatedAt: now,
            }),
            tx,
          );
        }

        await container.challengeRepository.save(
          Challenge.create({
            id: challengeId,
            orgId,
            title: "Scoring",
            slug: `score-ch-${Date.now()}`,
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
            startsAt: now,
            endsAt: new Date(now.getTime() + 864e5),
            submissionDeadline: new Date(now.getTime() + 864e5),
            tags: [],
            allowMultipleTeams: false,
            resultsPublic: false,
            submissionsPublic: false,
            maxTeamSize: 5,
            version: 1,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        await container.challengeRoundRepository.save(
          ChallengeRound.create({
            id: container.idGenerator.generate(),
            orgId,
            challengeId,
            sequence: 1,
            name: "Main",
            submissionOpensAt: now,
            submissionClosesAt: new Date(now.getTime() + 864e5),
            judgingOpensAt: now,
            judgingClosesAt: new Date(now.getTime() + 864e5),
            plannedResultsAt: null,
            version: 1,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );

        await container.participationRepository.saveRegistration(
          ChallengeRegistration.create({
            id: registrationId,
            orgId,
            challengeId,
            userId: ownerId,
            status: "APPROVED",
            registrationAnswers: {},
            answersSchemaVersion: 1,
            eligibilityDecision: "APPROVED",
            eligibilityReason: null,
            termsVersion: "v1",
            termsAcceptedAt: now,
            submittedAt: now,
            decidedAt: now,
            decidedByUserId: ownerId,
            version: 1,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        await container.participationRepository.saveParticipant(
          ChallengeParticipant.create({
            id: participantId,
            orgId,
            challengeId,
            userId: ownerId,
            registrationId,
            status: "ACTIVE",
            joinedAt: now,
            disqualifiedAt: null,
            disqualificationReason: null,
            version: 1,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        await container.teamRepository.save(
          Team.create({
            id: teamId,
            orgId,
            challengeId,
            name: "T",
            publicVisible: true,
            maxMembers: 5,
            leadParticipantId: participantId,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        await container.teamRepository.tryAddMember(
          TeamMembership.create({
            id: container.idGenerator.generate(),
            orgId,
            teamId,
            participantId,
            participantUserId: ownerId,
            role: "LEAD",
            status: "ACTIVE",
            version: 1,
            joinedAt: now,
            leftAt: null,
            createdAt: now,
          }),
          5,
          tx,
        );

        await container.submissionRepository.save(
          Submission.create({
            id: submissionId,
            orgId,
            challengeId,
            teamId,
            trackId: null,
            roundId: null,
            title: "Sub",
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
          }),
          tx,
        );
      },
    );

    // Rubric + assign via use cases (production path)
    const defined = await container.defineRubric.execute({
      actorUserId: ownerId,
      orgId,
      challengeId,
      name: "R",
      criteria: [{ name: "Impact", maxScore: 10, weight: 1 }],
    });
    if (!defined.ok) throw new Error(defined.error.message);
    rubricId = defined.value.rubricId;
    criterionId = defined.value.criterionIds[0]!;
    const activated = await container.activateRubric.execute({
      actorUserId: ownerId,
      orgId,
      rubricId: defined.value.rubricId,
    });
    if (!activated.ok) throw new Error(activated.error.message);

    const assigned = await container.assignJudge.execute({
      actorUserId: ownerId,
      orgId,
      challengeId,
      judgeUserId: judgeId,
      submissionId: null,
    });
    if (!assigned.ok) throw new Error(assigned.error.message);
    const conflictAssigned = await container.assignJudge.execute({
      actorUserId: ownerId,
      orgId,
      challengeId,
      judgeUserId: conflictJudgeId,
      submissionId,
    });
    if (!conflictAssigned.ok) throw new Error(conflictAssigned.error.message);
    const noConflictAssigned = await container.assignJudge.execute({
      actorUserId: ownerId,
      orgId,
      challengeId,
      judgeUserId: noConflictJudgeId,
      submissionId,
    });
    if (!noConflictAssigned.ok) throw new Error(noConflictAssigned.error.message);
  }, 30_000);

  afterAll(async () => {
    if (container) await container.dispose();
  });

  test("parallel score submits produce a single score row", async () => {
    const values = [3, 7, 5, 9, 4, 8, 6, 2];
    await Promise.all(
      values.map((value) =>
        container.submitScore.execute({
          actorUserId: judgeId,
          orgId,
          submissionId,
          criterionId,
          value,
        }),
      ),
    );

    const scores = await container.unitOfWork.run(
      { userId: judgeId, orgId: orgId, isSuperadmin: true },
      async (tx) => container.scoreRepository.listBySubmission(submissionId, tx),
    );

    const matching = scores.filter(
      (s) => s.criterionId === criterionId && s.judgeId === judgeId,
    );
    expect(matching.length).toBe(1);
    expect(values).toContain(matching[0]!.value);

    const scorecard = await container.unitOfWork.run(
      { userId: judgeId, orgId: orgId, isSuperadmin: true },
      async (tx) => {
        const assignment = await container.judgeAssignmentRepository.findEligibleAssignment(
          challengeId,
          judgeId,
          submissionId,
          tx,
        );
        if (!assignment) return null;
        const rubric = await container.rubricRepository.findByChallenge(
          orgId,
          challengeId,
          tx,
        );
        if (!rubric) return null;
        return container.scorecardRepository.findByAssignmentAndSubmission(
          assignment.id,
          submissionId,
          rubric.id,
          tx,
        );
      },
    );
    expect(scorecard).toBeTruthy();
    scorecardId = scorecard?.id ?? "";
    const criterionScores = await container.unitOfWork.run(
      { userId: judgeId, orgId: orgId, isSuperadmin: true },
      async (tx) =>
        scorecard
          ? container.scorecardRepository.listCriterionScores(scorecard.id, tx)
          : [],
    );
    expect(criterionScores.length).toBe(1);

    const finalized = await container.submitScorecard.execute({
      actorUserId: judgeId,
      orgId,
      submissionId,
      overallComment: "Complete",
    });
    expect(finalized.ok).toBe(true);

    const replay = await container.submitScore.execute({
      actorUserId: judgeId,
      orgId,
      submissionId,
      criterionId,
      value: 1,
    });
    expect(replay.ok).toBe(false);
    if (!replay.ok) expect(replay.error.details?.code).toBe("SCORECARD_ALREADY_FINALIZED");

    const recomputed = await container.recomputeLeaderboard.execute(orgId, challengeId);
    expect(recomputed.ok).toBe(true);
    if (recomputed.ok) expect(recomputed.value.entries).toBe(1);
  });

  test("declared conflict recuses judge and blocks scoring", async () => {
    const declared = await container.declareJudgeConflict.execute({
      actorUserId: conflictJudgeId,
      orgId,
      challengeId,
      submissionId,
      reason: "Prior collaboration with the team",
    });
    expect(declared.ok).toBe(true);

    const result = await container.submitScore.execute({
      actorUserId: conflictJudgeId,
      orgId,
      submissionId,
      criterionId,
      value: 5,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.details?.code).toBe("JUDGE_NOT_ASSIGNED");

    const audit = await container.unitOfWork.run(
      { userId: ownerId, orgId, isSuperadmin: false },
      (tx) => container.auditLogWriter.listForOrg(orgId, null, 100, tx),
    );
    expect(
      audit.items.some((entry) => entry.action === "JUDGE_CONFLICT_DECLARED"),
    ).toBe(true);
  });

  test("judge explicitly confirms no conflict and accepts assignment", async () => {
    const confirmed = await container.confirmJudgeNoConflict.execute({
      actorUserId: noConflictJudgeId,
      orgId,
      challengeId,
      submissionId,
    });
    expect(confirmed.ok).toBe(true);

    const state = await container.unitOfWork.run(
      { userId: ownerId, orgId, isSuperadmin: false },
      async (tx) => ({
        assignments:
          await container.judgeAssignmentRepository.listByChallenge(
            orgId,
            challengeId,
            tx,
          ),
        audit: await container.auditLogWriter.listForOrg(orgId, null, 100, tx),
      }),
    );
    const assignment = state.assignments.find(
      (item) => item.userId === noConflictJudgeId,
    );
    expect(assignment?.status).toBe("ACCEPTED");
    expect(assignment?.conflictStatus).toBe("NO_CONFLICT");
    expect(
      state.audit.items.some(
        (entry) => entry.action === "JUDGE_NO_CONFLICT_CONFIRMED",
      ),
    ).toBe(true);
  });

  test("rubric activation and scorecard reopening enforce authentication and capability", async () => {
    const unauthenticated = await container.activateRubric.execute({
      actorUserId: null,
      orgId,
      rubricId,
    });
    expect(unauthenticated.ok).toBe(false);
    if (!unauthenticated.ok) expect(unauthenticated.error.code).toBe("UNAUTHORIZED");

    const nonAdmin = await container.activateRubric.execute({
      actorUserId: judgeId,
      orgId,
      rubricId,
    });
    expect(nonAdmin.ok).toBe(false);
    if (!nonAdmin.ok) expect(nonAdmin.error.code).toBe("FORBIDDEN");

    const missingReason = await container.reopenScorecard.execute({
      actorUserId: ownerId,
      orgId,
      scorecardId,
      expectedVersion: 1,
      reason: " ",
    });
    expect(missingReason.ok).toBe(false);
    if (!missingReason.ok) expect(missingReason.error.code).toBe("VALIDATION");
  });

  test("new rubric version requires a reason, preserves old scorecards, and audits activation", async () => {
    const defined = await container.defineRubric.execute({
      actorUserId: ownerId,
      orgId,
      challengeId,
      name: "R v2",
      criteria: [
        {
          name: "Impact",
          minimumScore: 0,
          maxScore: 5,
          precision: 1,
          required: true,
          weight: 1,
        },
      ],
    });
    expect(defined.ok).toBe(true);
    if (!defined.ok) return;

    const withoutReason = await container.activateRubric.execute({
      actorUserId: ownerId,
      orgId,
      rubricId: defined.value.rubricId,
    });
    expect(withoutReason.ok).toBe(false);
    if (!withoutReason.ok) expect(withoutReason.error.code).toBe("VALIDATION");

    const activated = await container.activateRubric.execute({
      actorUserId: ownerId,
      orgId,
      rubricId: defined.value.rubricId,
      reason: "Updated scoring scale for the judging policy",
    });
    expect(activated.ok).toBe(true);
    if (activated.ok) expect(activated.value.versionNumber).toBe(2);

    const state = await container.unitOfWork.run(
      { userId: ownerId, orgId, isSuperadmin: false },
      async (tx) => {
        const oldRubric = await container.rubricRepository.findById(
          orgId,
          rubricId,
          tx,
        );
        const activeRubric = await container.rubricRepository.findByChallenge(
          orgId,
          challengeId,
          tx,
        );
        const scorecard = await container.scorecardRepository.findById(
          orgId,
          scorecardId,
          tx,
        );
        const audit = await container.auditLogWriter.listForOrg(orgId, null, 100, tx);
        return { oldRubric, activeRubric, scorecard, audit: audit.items };
      },
    );
    expect(state.oldRubric?.status).toBe("RETIRED");
    expect(state.activeRubric?.id).toBe(defined.value.rubricId);
    expect(state.scorecard?.rubricId).toBe(rubricId);
    const activationAudit = state.audit.find(
      (entry) =>
        entry.action === "RUBRIC_VERSION_ACTIVATED" &&
        entry.entityId === defined.value.rubricId,
    );
    expect(activationAudit).toBeTruthy();
    expect(activationAudit?.diff.reason).toBe(
      "Updated scoring scale for the judging policy",
    );

    const immutableUpdate = container.unitOfWork.run(
      { userId: ownerId, orgId, isSuperadmin: false },
      async (tx) => {
        const db = tx as {
          $executeRawUnsafe(query: string, ...values: unknown[]): Promise<number>;
        };
        return db.$executeRawUnsafe(
          "UPDATE rubrics SET name = 'tampered' WHERE id = $1::uuid",
          rubricId,
        );
      },
    );
    await expect(immutableUpdate).rejects.toThrow();
  });

  test("submitted scorecard reopening is versioned and audited", async () => {
    const before = await container.unitOfWork.run(
      { userId: ownerId, orgId, isSuperadmin: false },
      (tx) => container.scorecardRepository.findById(orgId, scorecardId, tx),
    );
    expect(before?.status).toBe("SUBMITTED");

    const attempts = await Promise.all([
      container.reopenScorecard.execute({
        actorUserId: ownerId,
        orgId,
        scorecardId,
        expectedVersion: before?.version ?? -1,
        reason: "Judge requested correction after final review",
      }),
      container.reopenScorecard.execute({
        actorUserId: ownerId,
        orgId,
        scorecardId,
        expectedVersion: before?.version ?? -1,
        reason: "Duplicate concurrent reopen request",
      }),
    ]);
    expect(attempts.filter((result) => result.ok)).toHaveLength(1);

    const after = await container.unitOfWork.run(
      { userId: ownerId, orgId, isSuperadmin: false },
      async (tx) => {
        const scorecard = await container.scorecardRepository.findById(
          orgId,
          scorecardId,
          tx,
        );
        const audit = await container.auditLogWriter.listForOrg(orgId, null, 100, tx);
        return { scorecard, audit: audit.items };
      },
    );
    expect(after.scorecard?.status).toBe("REOPENED");
    expect(after.scorecard?.version).toBe((before?.version ?? 0) + 1);
    expect(
      after.audit.some(
        (entry) =>
          entry.action === "SCORECARD_REOPENED" && entry.entityId === scorecardId,
      ),
    ).toBe(true);
  });
});
