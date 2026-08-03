import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { Challenge } from "../../src/domain/challenge/entities/Challenge";
import { User } from "../../src/domain/identity/entities/User";
import { Email } from "../../src/domain/identity/value-objects/Email";
import { Org } from "../../src/domain/organization/entities/Org";
import { OrgMembership } from "../../src/domain/organization/entities/OrgMembership";
import { ChallengeParticipant } from "../../src/domain/participation/entities/ChallengeParticipant";
import { ChallengeRegistration } from "../../src/domain/participation/entities/ChallengeRegistration";
import type { GraphQLContext } from "../../src/interfaces/graphql/context/GraphQLContext";
import { authorizeChallengeRealtime } from "../../src/interfaces/graphql/resolvers/results.resolvers";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";

describe("realtime authorization and revocation", () => {
  let container: AppContainer;
  let privateChallengeId = "";
  let publicChallengeId = "";
  let participant: User;
  let outsider: User;
  let participantSessionId = "";
  let outsiderSessionId = "";

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
    const now = container.clock.now();
    const ownerId = container.idGenerator.generate();
    const participantId = container.idGenerator.generate();
    const outsiderId = container.idGenerator.generate();
    const orgId = container.idGenerator.generate();
    privateChallengeId = container.idGenerator.generate();
    publicChallengeId = container.idGenerator.generate();

    const users = [
      User.create({
        id: ownerId,
        email: Email.fromTrusted(`rt-owner-${Date.now()}@example.com`),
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
      User.create({
        id: participantId,
        email: Email.fromTrusted(`rt-participant-${Date.now()}@example.com`),
        passwordHash: null,
        displayName: "Participant",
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
      User.create({
        id: outsiderId,
        email: Email.fromTrusted(`rt-outsider-${Date.now()}@example.com`),
        passwordHash: null,
        displayName: "Outsider",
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
    ];
    participant = users[1]!;
    outsider = users[2]!;

    await withMigrationOwnerTransaction(async (tx) => {
      for (const user of users) await container.userRepository.save(user, tx);
      await container.orgRepository.save(
        Org.create({
          id: orgId,
          name: "Realtime Org",
          slug: `realtime-org-${Date.now()}`,
          description: null,
          logoUrl: null,
          status: "ACTIVE",
          visibility: "PRIVATE",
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
          status: "ACTIVE",
          joinedAt: now,
          leftAt: null,
          version: 1,
          createdAt: now,
          updatedAt: now,
        }),
        tx,
      );

      for (const [id, visibility] of [
        [privateChallengeId, "PRIVATE"],
        [publicChallengeId, "PUBLIC"],
      ] as const) {
        await container.challengeRepository.save(
          Challenge.create({
            id,
            orgId,
            title: `Realtime ${visibility}`,
            slug: `realtime-${visibility.toLowerCase()}-${Date.now()}`,
            description: null,
            administrativeStatus: "PUBLISHED",
            visibility,
            timezone: "UTC",
            registrationMode: "OPEN",
            registrationApprovalRequired: false,
            scheduleVersion: 1,
            startsAt: now,
            endsAt: new Date(now.getTime() + 86_400_000),
            submissionDeadline: new Date(now.getTime() + 86_400_000),
            registrationOpensAt: now,
            registrationClosesAt: new Date(now.getTime() + 3_600_000),
            teamFormationOpensAt: null,
            teamFormationClosesAt: null,
            publishedAt: now,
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
          }),
          tx,
        );
      }

      const registrationId = container.idGenerator.generate();
      await container.participationRepository.saveRegistration(
        ChallengeRegistration.create({
          id: registrationId,
          orgId,
          challengeId: privateChallengeId,
          userId: participantId,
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
          id: container.idGenerator.generate(),
          orgId,
          challengeId: privateChallengeId,
          userId: participantId,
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
    });

    const participantSession = await container.sessionStore.create(
      {
        userId: participant.id,
        lastUsedOrgId: null,
        userAgent: "test",
        ipAddress: null,
        slidingTtlSeconds: 600,
        absoluteTtlSeconds: 600,
      },
      now,
    );
    participantSessionId = participantSession.id;
    const outsiderSession = await container.sessionStore.create(
      {
        userId: outsider.id,
        lastUsedOrgId: null,
        userAgent: "test",
        ipAddress: null,
        slidingTtlSeconds: 600,
        absoluteTtlSeconds: 600,
      },
      now,
    );
    outsiderSessionId = outsiderSession.id;
  }, 30_000);

  afterAll(async () => {
    if (container) await container.dispose();
  });

  test("participant may subscribe to private challenge and outsider may not", async () => {
    expect(
      await authorizeChallengeRealtime(
        context(participant, participantSessionId),
        privateChallengeId,
      ),
    ).toBe(true);
    expect(
      await authorizeChallengeRealtime(
        context(outsider, outsiderSessionId),
        privateChallengeId,
      ),
    ).toBe(false);
  });

  test("anonymous access follows public challenge RLS", async () => {
    expect(await authorizeChallengeRealtime(context(null, null), publicChallengeId)).toBe(
      true,
    );
    expect(
      await authorizeChallengeRealtime(context(null, null), privateChallengeId),
    ).toBe(false);
  });

  test("session revocation terminates authorization before the next event", async () => {
    await container.sessionStore.revoke(participantSessionId);
    expect(
      await authorizeChallengeRealtime(
        context(participant, participantSessionId),
        privateChallengeId,
      ),
    ).toBe(false);
  });

  function context(user: User | null, sessionId: string | null): GraphQLContext {
    return {
      container,
      sessionId,
    sessionCreatedAt: sessionId ? new Date() : null,
    user,
    isSuperadmin: false,
    platformRole: user?.platformRole ?? "USER",
      ipAddress: null,
      userAgent: "test",
      request: new Request("http://localhost/graphql"),
      loaders: {} as GraphQLContext["loaders"],
    };
  }
});
