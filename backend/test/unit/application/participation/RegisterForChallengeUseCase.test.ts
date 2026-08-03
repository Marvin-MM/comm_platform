import { describe, expect, test } from "bun:test";
import { RegisterForChallengeUseCase } from "../../../../src/application/participation/RegisterForChallengeUseCase";
import type { ChallengeRepository } from "../../../../src/domain/challenge/ports/ChallengeRepository";
import type { ChallengeRoundRepository } from "../../../../src/domain/challenge/ports/ChallengeRoundRepository";
import type { ParticipationRepository } from "../../../../src/domain/participation/ports/ParticipationRepository";
import { Challenge } from "../../../../src/domain/challenge/entities/Challenge";
import { ChallengeRegistration } from "../../../../src/domain/participation/entities/ChallengeRegistration";
import { ChallengeParticipant } from "../../../../src/domain/participation/entities/ChallengeParticipant";
import type { UnitOfWork, Transaction } from "../../../../src/domain/shared-kernel/ports/UnitOfWork";
import type { EventPublisher } from "../../../../src/domain/shared-kernel/ports/EventPublisher";
import type { RegistrationDefinitionRepository } from "../../../../src/domain/participation/ports/RegistrationDefinitionRepository";

class FakeUow implements UnitOfWork {
  async run<T>(_c: unknown, work: (tx: Transaction) => Promise<T>): Promise<T> {
    return work({});
  }
  async execute<T>(_c: unknown, op: (tx: Transaction) => Promise<T>): Promise<T> {
    return op({});
  }
}

describe("RegisterForChallengeUseCase", () => {
  const now = new Date("2026-06-06T12:00:00Z");
  const orgId = "11111111-1111-4111-8111-111111111111";
  const challengeId = "22222222-2222-4222-8222-222222222222";
  const userId = "33333333-3333-4333-8333-333333333333";
  const formVersionId = "44444444-4444-4444-8444-444444444444";
  const termsId = "55555555-5555-4555-8555-555555555555";

  const challenge = Challenge.create({
    id: challengeId,
    orgId,
    title: "Hack",
    slug: "hack",
    description: "d",
    administrativeStatus: "PUBLISHED",
    visibility: "PUBLIC",
    timezone: "UTC",
    registrationMode: "OPEN",
    registrationApprovalRequired: false,
    scheduleVersion: 1,
    startsAt: new Date("2026-06-01T00:00:00Z"),
    endsAt: new Date("2026-07-01T00:00:00Z"),
    submissionDeadline: new Date("2026-06-20T00:00:00Z"),
    registrationOpensAt: new Date("2026-06-01T00:00:00Z"),
    registrationClosesAt: new Date("2026-06-15T00:00:00Z"),
    teamFormationOpensAt: null,
    teamFormationClosesAt: null,
    publishedAt: new Date("2026-05-01T00:00:00Z"),
    cancelledAt: null,
    archivedAt: null,
    tags: [],
    allowMultipleTeams: true,
    resultsPublic: false,
    submissionsPublic: false,
    maxTeamSize: 5,
    version: 1,
    createdAt: now,
    updatedAt: now,
  });

  function makeUc(opts?: {
    approvalRequired?: boolean;
    existing?: ChallengeRegistration | null;
  }) {
    const regs = new Map<string, ChallengeRegistration>();
    const parts = new Map<string, ChallengeParticipant>();
    if (opts?.existing) regs.set(opts.existing.userId, opts.existing);

    const ch = opts?.approvalRequired
      ? challenge.withDraftDetails({ registrationApprovalRequired: true }, now)
      : challenge;

    const challenges: ChallengeRepository = {
      findById: async () => ch,
      findByIdForUpdate: async () => ch,
      findByIdGlobal: async () => ch,
    findManyByIdsGlobal: async () => [],
      findBySlug: async () => null,
      save: async () => undefined,
      updateIfVersion: async () => true,
      list: async () => ({ items: [], nextCursor: null }),
    };

    const rounds: ChallengeRoundRepository = {
      save: async () => undefined,
      listByChallenge: async () => [],
      findPrimary: async () => null,
      findById: async () => null,
      updateIfVersion: async () => true,
      deleteIfVersion: async () => true,
    };

    const participation: ParticipationRepository = {
      findRegistration: async (_c, u) => regs.get(u) ?? null,
      findRegistrationById: async () => null,
      saveRegistration: async (r) => {
        regs.set(r.userId, r);
      },
      listRegistrationsForChallenge: async () => [...regs.values()],
      listRegistrationsForUser: async () => [...regs.values()],
      findParticipant: async (_c, u) => parts.get(u) ?? null,
      saveParticipant: async (p) => {
        parts.set(p.userId, p);
      },
      listParticipants: async () => [...parts.values()],
    };

    const events: EventPublisher = {
      publish: async () => undefined,
      publishMany: async () => undefined,
    };
    const definitions: RegistrationDefinitionRepository = {
      findActive: async () => ({
        form: {
          id: formVersionId,
          orgId,
          challengeId,
          versionNumber: 1,
          status: "ACTIVE",
          fields: [
            {
              key: "motivation",
              label: "Motivation",
              type: "TEXTAREA",
              required: false,
              maximumLength: 2_000,
            },
          ],
          eligibilityNotice: null,
          createdByUserId: userId,
          activatedAt: now,
          retiredAt: null,
          createdAt: now,
        },
        terms: {
          id: termsId,
          orgId,
          challengeId,
          versionNumber: 1,
          status: "ACTIVE",
          title: "Terms",
          content: "Challenge terms",
          createdByUserId: userId,
          activatedAt: now,
          retiredAt: null,
          createdAt: now,
        },
      }),
      findFormById: async () => null,
      findTermsById: async () => null,
      replaceActive: async () => {
        throw new Error("not used");
      },
    };

    return {
      uc: new RegisterForChallengeUseCase(
        challenges,
        rounds,
        participation,
        definitions,
        events,
        new FakeUow(),
        { now: () => now },
        { generate: () => "reg-1" },
      ),
      regs,
      parts,
    };
  }

  test("public user registers and becomes participant without org membership", async () => {
    const { uc, parts } = makeUc();
    const result = await uc.execute({
      actorUserId: userId,
      challengeId,
      termsId,
      formVersionId,
      answers: { motivation: "learn" },
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.status).toBe("APPROVED");
      expect(result.value.participantId).toBeTruthy();
    }
    expect(parts.has(userId)).toBe(true);
  });

  test("unknown answer field rejected", async () => {
    const { uc } = makeUc();
    const result = await uc.execute({
      actorUserId: userId,
      challengeId,
      termsId,
      formVersionId,
      answers: { evil: true },
    });
    expect(result.ok).toBe(false);
  });

  test("approval-required stays UNDER_REVIEW without participant", async () => {
    const { uc, parts } = makeUc({ approvalRequired: true });
    const result = await uc.execute({
      actorUserId: userId,
      challengeId,
      termsId,
      formVersionId,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.status).toBe("UNDER_REVIEW");
      expect(result.value.participantId).toBeNull();
    }
    expect(parts.has(userId)).toBe(false);
  });

  test("duplicate registration conflicts", async () => {
    const existing = ChallengeRegistration.create({
      id: "r0",
      orgId,
      challengeId,
      userId,
      status: "APPROVED",
      registrationAnswers: {},
      answersSchemaVersion: 1,
      eligibilityDecision: "APPROVED",
      eligibilityReason: null,
      termsVersion: "v1",
      termsAcceptedAt: now,
      submittedAt: now,
      decidedAt: now,
      decidedByUserId: userId,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    const { uc } = makeUc({ existing });
    const result = await uc.execute({
      actorUserId: userId,
      challengeId,
      termsId,
      formVersionId,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("CONFLICT");
  });
});
