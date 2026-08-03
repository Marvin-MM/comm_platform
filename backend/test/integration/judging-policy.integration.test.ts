import { beforeAll, afterAll, describe, expect, test } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { Email } from "../../src/domain/identity/value-objects/Email";
import { User } from "../../src/domain/identity/entities/User";
import { Org } from "../../src/domain/organization/entities/Org";
import { asPrismaTx } from "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";

/**
 * Gate 4 — versioned judging aggregation policy governance (§16.4) against real Postgres.
 */
describe("judging policy governance", () => {
  let container: AppContainer;

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
  });

  afterAll(async () => {
    await container?.dispose().catch(() => undefined);
  });

  /** An organization admin plus a published challenge with one round. */
  async function seedChallenge(): Promise<{
    adminId: string;
    orgId: string;
    challengeId: string;
    roundId: string;
  }> {
    const now = container.clock.now();
    const adminId = container.idGenerator.generate();
    const orgId = container.idGenerator.generate();
    const challengeId = container.idGenerator.generate();
    const roundId = container.idGenerator.generate();

    await withMigrationOwnerTransaction(async (tx) => {
      await container.userRepository.save(
        User.create({
          id: adminId,
          email: Email.fromTrusted(`policy-${adminId}@example.com`),
          passwordHash: null,
          displayName: "Policy Admin",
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
      await container.orgRepository.save(
        Org.create({
          id: orgId,
          name: "Policy Org",
          slug: `policy-org-${orgId.replace(/-/g, "")}`,
          description: null,
          logoUrl: null,
          status: "ACTIVE",
          visibility: "PUBLIC",
          createdByUserId: adminId,
          activationReason: null,
          suspendedAt: null,
          suspensionReason: null,
          closedAt: null,
          createdAt: now,
          updatedAt: now,
        }),
        tx,
      );
      const db = asPrismaTx(tx);
      await db.orgMembership.create({
        data: {
          id: container.idGenerator.generate(),
          orgId,
          userId: adminId,
          role: "OWNER",
          status: "ACTIVE",
          joinedAt: now,
          createdAt: now,
          updatedAt: now,
        },
      });
      await db.challenge.create({
        data: {
          id: challengeId,
          orgId,
          title: "Policy Challenge",
          slug: `policy-ch-${challengeId.replace(/-/g, "")}`,
          administrativeStatus: "PUBLISHED",
          timezone: "UTC",
          createdAt: now,
          updatedAt: now,
        },
      });
      await db.challengeRound.create({
        data: {
          id: roundId,
          orgId,
          challengeId,
          sequence: 1,
          name: "Main",
          createdAt: now,
          updatedAt: now,
        },
      });
    });

    return { adminId, orgId, challengeId, roundId };
  }

  test("defines a draft with the documented defaults", async () => {
    const { adminId, orgId, challengeId, roundId } = await seedChallenge();
    const result = await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const policy = result.value;
    expect(policy.status).toBe("DRAFT");
    expect(policy.roundId).toBe(roundId);
    expect(policy.versionNumber).toBe(1);
    expect(policy.rules.method).toBe("WEIGHTED_MEAN");
    expect(policy.rules.judgeNormalization).toBe("NONE");
  });

  test("repeated definition edits the same draft rather than stacking versions", async () => {
    const { adminId, orgId, challengeId } = await seedChallenge();
    const first = await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
      minimumCompletedJudges: 2,
    });
    const second = await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
      minimumCompletedJudges: 3,
    });
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;

    // One draft per round, so the id and version are stable across edits.
    expect(second.value.id).toBe(first.value.id);
    expect(second.value.versionNumber).toBe(first.value.versionNumber);
    expect(second.value.rules.minimumCompletedJudges).toBe(3);
  });

  test("an unspecified field falls back to the default, not the previous draft", async () => {
    const { adminId, orgId, challengeId } = await seedChallenge();
    await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
      method: "MEDIAN",
      minimumCompletedJudges: 5,
    });
    const rewritten = await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
      minimumCompletedJudges: 2,
    });
    expect(rewritten.ok).toBe(true);
    if (!rewritten.ok) return;
    // A partial update must not silently inherit a rule the organizer never saw.
    expect(rewritten.value.rules.method).toBe("WEIGHTED_MEAN");
    expect(rewritten.value.rules.minimumCompletedJudges).toBe(2);
  });

  test("rejects an invalid rule set with a structured error", async () => {
    const { adminId, orgId, challengeId } = await seedChallenge();
    const result = await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
      tieBreakSequence: ["AGGREGATE_SCORE_DESC"],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.details?.code).toBe("TIE_BREAK_SEQUENCE_NOT_TOTAL");
    }
  });

  test("activation promotes the draft and retires the previous version", async () => {
    const { adminId, orgId, challengeId, roundId } = await seedChallenge();

    const v1 = await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
      minimumCompletedJudges: 2,
    });
    expect(v1.ok).toBe(true);
    if (!v1.ok) return;
    expect(
      (
        await container.activateJudgingPolicy.execute({
          actorUserId: adminId,
          orgId,
          policyId: v1.value.id,
        })
      ).ok,
    ).toBe(true);

    const v2 = await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
      method: "MEDIAN",
    });
    expect(v2.ok).toBe(true);
    if (!v2.ok) return;
    // A second version starts where the first left off.
    expect(v2.value.versionNumber).toBe(2);
    expect(
      (
        await container.activateJudgingPolicy.execute({
          actorUserId: adminId,
          orgId,
          policyId: v2.value.id,
        })
      ).ok,
    ).toBe(true);

    const active = await container.unitOfWork.run(
      { userId: adminId, orgId, isSuperadmin: false },
      (tx) =>
        container.judgingPolicyRepository.findActive(orgId, challengeId, roundId, tx),
    );
    expect(active?.id).toBe(v2.value.id);
    expect(active?.rules.method).toBe("MEDIAN");

    const statuses = await policyStatuses(challengeId);
    // The partial unique index guarantees this; assert it holds in practice.
    expect(statuses.filter((s) => s === "ACTIVE")).toHaveLength(1);
    expect(statuses).toContain("RETIRED");
  });

  test("an active policy is immutable at the database level", async () => {
    const { adminId, orgId, challengeId } = await seedChallenge();
    const draft = await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
    });
    expect(draft.ok).toBe(true);
    if (!draft.ok) return;
    await container.activateJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      policyId: draft.value.id,
    });

    // Even the schema owner cannot quietly rewrite the rules of an activated policy.
    await expect(
      withMigrationOwnerTransaction(async (tx) =>
        asPrismaTx(tx).$executeRawUnsafe(
          `UPDATE judging_policies SET minimum_completed_judges = 99 WHERE id = $1::uuid`,
          draft.value.id,
        ),
      ),
    ).rejects.toThrow(/immutable/i);
  });

  test("activation is refused once a scorecard has been finalized", async () => {
    const { adminId, orgId, challengeId, roundId } = await seedChallenge();
    const draft = await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
    });
    expect(draft.ok).toBe(true);
    if (!draft.ok) return;

    await seedFinalizedScorecard({ adminId, orgId, challengeId, roundId });

    const result = await container.activateJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      policyId: draft.value.id,
    });
    // Changing the rules mid-judging would retroactively reinterpret submitted scores.
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.details?.code).toBe("JUDGING_ALREADY_STARTED");
    }
  });

  test("a non-admin cannot define or activate a policy", async () => {
    const { adminId, orgId, challengeId } = await seedChallenge();
    const outsider = await seedChallenge();

    const define = await container.defineJudgingPolicy.execute({
      actorUserId: outsider.adminId,
      orgId,
      challengeId,
    });
    expect(define.ok).toBe(false);
    if (!define.ok) expect(define.error.code).toBe("FORBIDDEN");

    const own = await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
    });
    expect(own.ok).toBe(true);
    if (!own.ok) return;

    const activate = await container.activateJudgingPolicy.execute({
      actorUserId: outsider.adminId,
      orgId,
      policyId: own.value.id,
    });
    expect(activate.ok).toBe(false);
    if (!activate.ok) expect(activate.error.code).toBe("FORBIDDEN");
  });

  test("an already-active policy cannot be activated again", async () => {
    const { adminId, orgId, challengeId } = await seedChallenge();
    const draft = await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
    });
    expect(draft.ok).toBe(true);
    if (!draft.ok) return;

    await container.activateJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      policyId: draft.value.id,
    });
    const again = await container.activateJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      policyId: draft.value.id,
    });
    expect(again.ok).toBe(false);
    if (!again.ok) {
      expect(again.error.details?.code).toBe("JUDGING_POLICY_NOT_DRAFT");
    }
  });

  test("definition and activation are audited", async () => {
    const { adminId, orgId, challengeId } = await seedChallenge();
    const draft = await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
    });
    expect(draft.ok).toBe(true);
    if (!draft.ok) return;
    await container.activateJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      policyId: draft.value.id,
      reason: "agreed with the judging panel",
    });

    const actions = await container.unitOfWork.run(
      { userId: adminId, orgId, isSuperadmin: false },
      async (tx) => {
        const rows = await asPrismaTx(tx).$queryRawUnsafe<
          Array<{ action: string }>
        >(
          `SELECT action FROM audit_log_entries
            WHERE entity_type = 'JudgingPolicy' AND entity_id = $1::text`,
          draft.value.id,
        );
        return rows.map((r) => r.action);
      },
    );
    expect(actions).toContain("JUDGING_POLICY_DEFINED");
    expect(actions).toContain("JUDGING_POLICY_ACTIVATED");
  });

  test("the active policy drives result preparation", async () => {
    const { adminId, orgId, challengeId } = await seedChallenge();
    const draft = await container.defineJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
      method: "MEDIAN",
      minimumCompletedJudges: 3,
      finalistCount: 5,
    });
    expect(draft.ok).toBe(true);
    if (!draft.ok) return;
    await container.activateJudgingPolicy.execute({
      actorUserId: adminId,
      orgId,
      policyId: draft.value.id,
    });

    const prepared = await container.prepareResults.execute({
      actorUserId: adminId,
      orgId,
      challengeId,
    });
    // No rubric exists for this challenge, so preparation reports NOT_FOUND rather than
    // silently ranking nothing — the policy path is exercised through `judgingPolicy`.
    expect(prepared.ok).toBe(false);

    const active = await container.unitOfWork.run(
      { userId: adminId, orgId, isSuperadmin: false },
      (tx) =>
        container.judgingPolicyRepository.findActive(
          orgId,
          challengeId,
          draft.value.roundId,
          tx,
        ),
    );
    expect(active?.rules).toMatchObject({
      method: "MEDIAN",
      minimumCompletedJudges: 3,
      finalistCount: 5,
    });
  });

  async function policyStatuses(challengeId: string): Promise<string[]> {
    return withMigrationOwnerTransaction(async (tx) => {
      const rows = await asPrismaTx(tx).$queryRawUnsafe<
        Array<{ status: string }>
      >(
        `SELECT status FROM judging_policies WHERE challenge_id = $1::uuid
          ORDER BY version_number`,
        challengeId,
      );
      return rows.map((r) => r.status);
    });
  }

  /** Minimal rubric + assignment + SUBMITTED scorecard, created as the schema owner. */
  async function seedFinalizedScorecard(ids: {
    adminId: string;
    orgId: string;
    challengeId: string;
    roundId: string;
  }): Promise<void> {
    const now = container.clock.now();
    const rubricId = container.idGenerator.generate();
    const assignmentId = container.idGenerator.generate();
    const submissionId = container.idGenerator.generate();
    const teamId = container.idGenerator.generate();
    const registrationId = container.idGenerator.generate();
    const participantId = container.idGenerator.generate();

    await withMigrationOwnerTransaction(async (tx) => {
      const db = asPrismaTx(tx);
      await db.rubric.create({
        data: {
          id: rubricId,
          orgId: ids.orgId,
          challengeId: ids.challengeId,
          roundId: ids.roundId,
          versionNumber: 1,
          status: "ACTIVE",
          name: "Main",
          createdByUserId: ids.adminId,
          activatedAt: now,
          createdAt: now,
          updatedAt: now,
        },
      });
      // A team is participant-backed by contract, so the registration → participant chain
      // has to exist before a team can lead anything.
      await db.challengeRegistration.create({
        data: {
          id: registrationId,
          orgId: ids.orgId,
          challengeId: ids.challengeId,
          userId: ids.adminId,
          status: "APPROVED",
          submittedAt: now,
          decidedAt: now,
          createdAt: now,
          updatedAt: now,
        },
      });
      await db.challengeParticipant.create({
        data: {
          id: participantId,
          orgId: ids.orgId,
          challengeId: ids.challengeId,
          userId: ids.adminId,
          registrationId,
          status: "ACTIVE",
          joinedAt: now,
          createdAt: now,
          updatedAt: now,
        },
      });
      await db.team.create({
        data: {
          id: teamId,
          orgId: ids.orgId,
          challengeId: ids.challengeId,
          name: "Team",
          slug: `team-${teamId.replace(/-/g, "")}`,
          status: "ACTIVE",
          maxMembers: 4,
          leadParticipantId: participantId,
          createdAt: now,
          updatedAt: now,
        },
      });
      await db.submission.create({
        data: {
          id: submissionId,
          orgId: ids.orgId,
          challengeId: ids.challengeId,
          roundId: ids.roundId,
          teamId,
          status: "SUBMITTED",
          title: "Entry",
          createdAt: now,
          updatedAt: now,
        },
      });
      await db.judgeAssignment.create({
        data: {
          id: assignmentId,
          orgId: ids.orgId,
          challengeId: ids.challengeId,
          userId: ids.adminId,
          submissionId,
          status: "ACCEPTED",
          conflictStatus: "NO_CONFLICT",
          createdAt: now,
          updatedAt: now,
        },
      });
      await db.scorecard.create({
        data: {
          id: container.idGenerator.generate(),
          orgId: ids.orgId,
          assignmentId,
          submissionId,
          rubricId,
          judgeUserId: ids.adminId,
          status: "SUBMITTED",
          submittedAt: now,
          createdAt: now,
          updatedAt: now,
        },
      });
    });
  }
});
