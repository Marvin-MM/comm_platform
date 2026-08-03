import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { Email } from "../../src/domain/identity/value-objects/Email";
import { User } from "../../src/domain/identity/entities/User";
import { Org } from "../../src/domain/organization/entities/Org";
import { OrgMembership } from "../../src/domain/organization/entities/OrgMembership";
import { Challenge } from "../../src/domain/challenge/entities/Challenge";
import { ChallengeRegistration } from "../../src/domain/participation/entities/ChallengeRegistration";
import { ChallengeParticipant } from "../../src/domain/participation/entities/ChallengeParticipant";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";
import { asPrismaTx } from "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork";

/**
 * Concurrent one-time invitation acceptance with maxMembers=2: lead already occupies 1 seat →
 * exactly one of N joiners should succeed.
 */
describe("concurrent team join capacity", () => {
  let container: AppContainer;
  let orgId = "";
  let ownerId = "";
  let teamId = "";
  let acceptedUserId = "";
  const invitations: Array<{
    userId: string;
    invitationId: string;
    inviteToken: string;
  }> = [];
  const joinerIds: string[] = [];

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
    const now = container.clock.now();
    ownerId = container.idGenerator.generate();
    orgId = container.idGenerator.generate();
    const challengeId = container.idGenerator.generate();

    await withMigrationOwnerTransaction(
      async (tx) => {
        await container.userRepository.save(
          User.create({
            id: ownerId,
            email: Email.fromTrusted(`cap-owner-${Date.now()}@example.com`),
            passwordHash: null,
            displayName: "Owner",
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

        for (let i = 0; i < 6; i++) {
          const id = container.idGenerator.generate();
          joinerIds.push(id);
          await container.userRepository.save(
            User.create({
              id,
              email: Email.fromTrusted(`joiner${i}-${Date.now()}@example.com`),
              passwordHash: null,
              displayName: `J${i}`,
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
            name: "Cap Org",
            slug: `cap-org-${Date.now()}`,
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

        await container.membershipRepository.save(
          OrgMembership.create({
            id: container.idGenerator.generate(),
            orgId,
            userId: ownerId,
            role: "OWNER",
            active: true,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );

        await container.challengeRepository.save(
          Challenge.create({
            id: challengeId,
            orgId,
            title: "Cap",
            slug: `cap-ch-${Date.now()}`,
            description: "d",
          administrativeStatus: "PUBLISHED",
          timezone: "UTC",
          registrationMode: "OPEN",
          registrationApprovalRequired: false,
          scheduleVersion: 1,
          registrationOpensAt: new Date(now.getTime() - 120_000),
          registrationClosesAt: new Date(now.getTime() - 90_000),
          teamFormationOpensAt: null,
          teamFormationClosesAt: null,
          publishedAt: now,
          cancelledAt: null,
          archivedAt: null,
            visibility: "PUBLIC",
            startsAt: new Date(now.getTime() - 60_000),
            endsAt: new Date(now.getTime() + 864e5),
            submissionDeadline: new Date(now.getTime() + 864e5),
            tags: [],
            allowMultipleTeams: true,
            resultsPublic: false,
            submissionsPublic: false,
            maxTeamSize: 2,
            version: 1,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );

        const ownerRegistrationId = container.idGenerator.generate();
        await container.participationRepository.saveRegistration(
          ChallengeRegistration.create({
            id: ownerRegistrationId,
            orgId,
            challengeId,
            userId: ownerId,
            status: "APPROVED",
            registrationAnswers: {},
            answersSchemaVersion: 1,
            eligibilityDecision: "APPROVED",
            eligibilityReason: null,
            termsVersion: "test",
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
            id: container.idGenerator.generate(),
            orgId,
            challengeId,
            userId: ownerId,
            registrationId: ownerRegistrationId,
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
      },
    );

    for (const joinerId of joinerIds) {
      await container.unitOfWork.run(
        { userId: joinerId, orgId: orgId, isSuperadmin: false },
        async (tx) => {
          const registrationId = container.idGenerator.generate();
          await container.participationRepository.saveRegistration(
            ChallengeRegistration.create({
              id: registrationId,
              orgId,
              challengeId,
              userId: joinerId,
              status: "APPROVED",
              registrationAnswers: {},
              answersSchemaVersion: 1,
              eligibilityDecision: "APPROVED",
              eligibilityReason: null,
              termsVersion: "test",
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
              id: container.idGenerator.generate(),
              orgId,
              challengeId,
              userId: joinerId,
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
        },
      );
    }

    const created = await container.createTeam.execute({
      actorUserId: ownerId,
      orgId,
      challengeId,
      name: "Tiny Team",
    });
    if (!created.ok) throw new Error(created.error.message);
    teamId = created.value.teamId;
    for (const userId of joinerIds) {
      const invitation = await container.createTeamInvitation.execute({
        actorUserId: ownerId,
        orgId,
        teamId,
        invitedUserId: userId,
      });
      if (!invitation.ok) throw new Error(invitation.error.message);
      invitations.push({ userId, ...invitation.value });
    }
  }, 30_000);

  afterAll(async () => {
    if (container) await container.dispose();
  });

  test("at most one concurrent joiner fills remaining capacity", async () => {
    const results = await Promise.all(
      invitations.map((invitation) =>
        container.respondToTeamInvitation.execute({
          actorUserId: invitation.userId,
          orgId,
          invitationId: invitation.invitationId,
          inviteToken: invitation.inviteToken,
          response: "ACCEPT",
        }),
      ),
    );
    const okCount = results.filter((r) => r.ok).length;
    if (okCount !== 1) {
      throw new Error(
        `Expected one successful join, received: ${JSON.stringify(
          results.map((result) =>
            result.ok
              ? { ok: true }
              : {
                  ok: false,
                  code: result.error.code,
                  message: result.error.message,
                  details: result.error.details,
                },
          ),
        )}`,
      );
    }

    const count = await container.unitOfWork.run(
      { userId: ownerId, orgId: orgId, isSuperadmin: false },
      async (tx) => container.teamRepository.countMembers(teamId, tx),
    );
    expect(count).toBe(2);

    const memberships = await container.unitOfWork.run(
      { userId: ownerId, orgId: orgId, isSuperadmin: false },
      async (tx) => container.teamRepository.listMemberships(teamId, tx),
    );
    expect(memberships.every((member) => member.participantId)).toBe(true);

    const acceptedIndex = results.findIndex((result) => result.ok);
    const acceptedInvitation = invitations[acceptedIndex]!;
    acceptedUserId = acceptedInvitation.userId;
    const replay = await container.respondToTeamInvitation.execute({
      actorUserId: acceptedInvitation.userId,
      orgId,
      invitationId: acceptedInvitation.invitationId,
      inviteToken: acceptedInvitation.inviteToken,
      response: "ACCEPT",
    });
    expect(replay.ok).toBe(false);

    const outboxPayloads = await container.unitOfWork.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) =>
        asPrismaTx(tx).outboxEvent.findMany({
          where: { aggregateId: acceptedInvitation.invitationId },
          select: { payload: true },
        }),
    );
    expect(JSON.stringify(outboxPayloads)).not.toContain(
      acceptedInvitation.inviteToken,
    );

    const pendingIndex = results.findIndex((result) => !result.ok);
    const pendingInvitation = invitations[pendingIndex]!;
    await expect(
      container.unitOfWork.run(
        {
          userId: pendingInvitation.userId,
          orgId,
          isSuperadmin: false,
        },
        async (tx) =>
          asPrismaTx(tx).teamInvitation.update({
            where: { id: pendingInvitation.invitationId },
            data: { status: "ACCEPTED", acceptedAt: container.clock.now() },
          }),
      ),
    ).rejects.toThrow();
  });

  test("removed participant rejoins only through a fresh single-use invitation", async () => {
    const removed = await container.removeTeamMember.execute({
      actorUserId: ownerId,
      orgId,
      teamId,
      targetUserId: acceptedUserId,
    });
    expect(removed.ok).toBe(true);

    const invitation = await container.createTeamInvitation.execute({
      actorUserId: ownerId,
      orgId,
      teamId,
      invitedUserId: acceptedUserId,
    });
    expect(invitation.ok).toBe(true);
    if (!invitation.ok) return;

    const accepted = await container.respondToTeamInvitation.execute({
      actorUserId: acceptedUserId,
      orgId,
      invitationId: invitation.value.invitationId,
      inviteToken: invitation.value.inviteToken,
      response: "ACCEPT",
    });
    expect(accepted.ok).toBe(true);

    const membership = await container.unitOfWork.run(
      { userId: acceptedUserId, orgId, isSuperadmin: false },
      (tx) => container.teamRepository.findMembership(teamId, acceptedUserId, tx),
    );
    expect(membership?.status).toBe("ACTIVE");

    const submission = await container.createSubmission.execute({
      actorUserId: acceptedUserId,
      orgId,
      teamId,
      title: "Runtime participant submission",
    });
    expect(submission.ok).toBe(true);
  });

  test("competing approvals cannot overfill the final slot", async () => {
    const challengeTeam = await container.unitOfWork.run(
      { userId: ownerId, orgId, isSuperadmin: false },
      (tx) => container.teamRepository.findById(orgId, teamId, tx),
    );
    if (!challengeTeam) throw new Error("Fixture team missing");
    const created = await container.createTeam.execute({
      actorUserId: ownerId,
      orgId,
      challengeId: challengeTeam.challengeId,
      name: `Request Team ${Date.now()}`,
    });
    if (!created.ok) throw new Error(created.error.message);

    const requesters = joinerIds.slice(1, 3);
    const requests = await Promise.all(
      requesters.map((actorUserId) =>
        container.requestToJoinTeam.execute({
          actorUserId,
          orgId,
          teamId: created.value.teamId,
          message: "I would like to join",
        }),
      ),
    );
    expect(requests.every((request) => request.ok)).toBe(true);

    const approvals = await Promise.all(
      requests.map((request) => {
        if (!request.ok) throw request.error;
        return container.decideTeamJoinRequest.execute({
          actorUserId: ownerId,
          orgId,
          requestId: request.value.requestId,
          decision: "APPROVE",
        });
      }),
    );
    expect(approvals.filter((approval) => approval.ok)).toHaveLength(1);
    const count = await container.unitOfWork.run(
      { userId: ownerId, orgId, isSuperadmin: false },
      (tx) => container.teamRepository.countMembers(created.value.teamId, tx),
    );
    expect(count).toBe(2);

    const pendingIndex = approvals.findIndex((approval) => !approval.ok);
    const pendingRequest = requests[pendingIndex]!;
    if (!pendingRequest.ok) throw pendingRequest.error;
    await expect(
      container.unitOfWork.run(
        {
          userId: requesters[pendingIndex]!,
          orgId,
          isSuperadmin: false,
        },
        async (tx) =>
          asPrismaTx(tx).teamJoinRequest.update({
            where: { id: pendingRequest.value.requestId },
            data: {
              status: "APPROVED",
              decidedAt: container.clock.now(),
              decidedByUserId: requesters[pendingIndex]!,
            },
          }),
      ),
    ).rejects.toThrow();
  });

  test("roster lock is versioned, audited, and blocks roster mutations", async () => {
    const before = await container.unitOfWork.run(
      { userId: ownerId, orgId, isSuperadmin: false },
      (tx) => container.teamRepository.findById(orgId, teamId, tx),
    );
    if (!before) throw new Error("Fixture team missing");

    const locked = await container.setTeamRosterLock.execute({
      actorUserId: ownerId,
      orgId,
      teamId,
      locked: true,
      expectedVersion: before.version,
      reason: "Freeze roster for final review",
    });
    expect(locked.ok).toBe(true);
    if (!locked.ok) return;
    expect(locked.value.status).toBe("LOCKED");
    expect(locked.value.version).toBe(before.version + 1);

    const invite = await container.createTeamInvitation.execute({
      actorUserId: ownerId,
      orgId,
      teamId,
      invitedUserId: joinerIds.at(-1),
    });
    expect(invite.ok).toBe(false);
    if (!invite.ok) {
      expect(invite.error.details?.code).toBe("TEAM_ROSTER_LOCKED");
    }

    const remove = await container.removeTeamMember.execute({
      actorUserId: ownerId,
      orgId,
      teamId,
      targetUserId: acceptedUserId,
    });
    expect(remove.ok).toBe(false);
    if (!remove.ok) {
      expect(remove.error.details?.code).toBe("TEAM_ROSTER_LOCKED");
    }

    const unlocked = await container.setTeamRosterLock.execute({
      actorUserId: ownerId,
      orgId,
      teamId,
      locked: false,
      expectedVersion: locked.value.version,
      reason: "Reopen roster after review",
    });
    expect(unlocked.ok).toBe(true);
    if (unlocked.ok) expect(unlocked.value.status).toBe("ACTIVE");

    const audit = await container.unitOfWork.run(
      { userId: ownerId, orgId, isSuperadmin: false },
      (tx) => container.auditLogWriter.listForOrg(orgId, null, 100, tx),
    );
    expect(
      audit.items.some((entry) => entry.action === "TEAM_ROSTER_LOCKED"),
    ).toBe(true);
    expect(
      audit.items.some((entry) => entry.action === "TEAM_ROSTER_UNLOCKED"),
    ).toBe(true);
  });
});
