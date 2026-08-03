import { describe, expect, test } from "bun:test";
import { CompleteMediaUploadUseCase } from "../../../../src/application/media/CompleteMediaUploadUseCase";
import type { MediaUploadIntentStore } from "../../../../src/domain/media/ports/MediaUploadIntentStore";
import type { SubmissionRepository } from "../../../../src/domain/submission/ports/SubmissionRepository";
import type { TeamRepository } from "../../../../src/domain/team/ports/TeamRepository";
import type { ImageStorage } from "../../../../src/domain/shared-kernel/ports/ImageStorage";
import type { UnitOfWork } from "../../../../src/domain/shared-kernel/ports/UnitOfWork";
import type { Clock } from "../../../../src/domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../../../src/domain/shared-kernel/ports/IdGenerator";
import type { EventPublisher } from "../../../../src/domain/shared-kernel/ports/EventPublisher";
import type { DomainEvent } from "../../../../src/domain/shared-kernel/ports/EventPublisher";
import type {
  MediaUploadIntentRecord,
} from "../../../../src/domain/media/ports/MediaUploadIntentStore";
import { Submission } from "../../../../src/domain/submission/entities/Submission";
import { TeamMembership } from "../../../../src/domain/team/entities/Team";
import type { Transaction } from "../../../../src/domain/shared-kernel/ports/UnitOfWork";
import type { StoredImage } from "../../../../src/domain/shared-kernel/ports/ImageStorage";

function unexpected(): never {
  throw new Error("unexpected call");
}

describe("CompleteMediaUploadUseCase", () => {
  test("rejects invalid Cloudinary response signature before fetch or transaction", async () => {
    let fetched = false;
    let openedTransaction = false;

    const intents: MediaUploadIntentStore = {
      save: async () => unexpected(),
      findById: async () => unexpected(),
      findByIdForUpdate: async () => unexpected(),
      findByPublicId: async () => unexpected(),
    };
    const submissions: SubmissionRepository = {
      findById: async () => unexpected(),
      findByTeam: async () => unexpected(),
      save: async () => unexpected(),
      saveRevision: async () => unexpected(),
      findRevision: async () => null,
      listByChallenge: async () => unexpected(),
      countAssets: async () => unexpected(),
      saveAsset: async () => unexpected(),
      trySaveAssetWithinLimit: async () => unexpected(),
      findAsset: async () => unexpected(),
      deleteAsset: async () => unexpected(),
      listAssets: async () => unexpected(),
    };
    const teams: TeamRepository = {
      findById: async () => unexpected(),
      save: async () => unexpected(),
      updateIfVersion: async () => unexpected(),
      listByChallenge: async () => unexpected(),
      countMembers: async () => unexpected(),
      tryAddMember: async () => unexpected(),
      findMembership: async () => unexpected(),
      listMemberships: async () => unexpected(),
      transferLead: async () => unexpected(),
      markMembershipLeft: async () => unexpected(),
      markMembershipRemoved: async () => unexpected(),
      findUserTeamInChallenge: async () => unexpected(),
      hasSubmission: async () => unexpected(),
    };
    const images: ImageStorage = {
      delete: async () => unexpected(),
      createSignedUpload: () => unexpected(),
      verifyUploadResponseSignature: () => false,
      fetchAndVerifyResource: async () => {
        fetched = true;
        return null;
      },
    };
    const uow: UnitOfWork = {
      run: async () => {
        openedTransaction = true;
        return unexpected();
      },
      execute: async () => {
        openedTransaction = true;
        return unexpected();
      },
    };
    const clock: Clock = { now: () => new Date("2026-07-26T00:00:00.000Z") };
    const ids: IdGenerator = { generate: () => "asset-id" };
    const events: EventPublisher = {
      publish: async () => unexpected(),
      publishMany: async () => unexpected(),
    };

    const useCase = new CompleteMediaUploadUseCase(
      intents,
      submissions,
      teams,
      images,
      events,
      uow,
      clock,
      ids,
    );

    const result = await useCase.execute({
      actorUserId: "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa",
      intentId: "bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb",
      publicId: "orgs/org/submissions/sub/intent",
      version: 1,
      signature: "0".repeat(40),
    });

    expect(result.ok).toBe(false);
    expect(result.ok ? null : result.error.code).toBe("VALIDATION");
    expect(fetched).toBe(false);
    expect(openedTransaction).toBe(false);
  });

  test("rejects a signed completion whose public id does not match its intent", async () => {
    const harness = makeHarness();
    const result = await harness.execute({ publicId: "controlled/other-id" });
    expect(result.ok).toBe(false);
    expect(result.ok ? null : result.error.code).toBe("VALIDATION");
    expect(harness.intent.status).toBe("CREATED");
    expect(harness.events).toHaveLength(0);
  });

  test("rejects oversized resources and commits outbox-backed cleanup", async () => {
    const harness = makeHarness({
      resource: {
        publicId: PUBLIC_ID,
        secureUrl: "https://res.cloudinary.com/test/image/upload/x.png",
        width: 640,
        height: 480,
        bytes: 2_000_001,
        format: "png",
      },
    });
    const result = await harness.execute();
    expect(result.ok).toBe(false);
    expect(harness.intent.status).toBe("REJECTED");
    expect(harness.events).toHaveLength(1);
    expect(harness.events[0]?.type).toBe("media.cleanup.requested");
    expect(harness.events[0]?.payload).toEqual({
      publicId: PUBLIC_ID,
      reason: "maximum_bytes_exceeded",
    });
  });

  test("rejects unsupported formats instead of trusting an eager derivative", async () => {
    const harness = makeHarness({
      resource: {
        publicId: PUBLIC_ID,
        secureUrl: "https://res.cloudinary.com/test/image/upload/x.gif",
        width: 640,
        height: 480,
        bytes: 100,
        format: "gif",
      },
    });
    const result = await harness.execute();
    expect(result.ok).toBe(false);
    expect(harness.intent.status).toBe("REJECTED");
    expect(harness.events[0]?.payload.reason).toBe("format_not_allowed");
  });

  test("rejects resources Cloudinary does not confirm as images", async () => {
    const harness = makeHarness({ resource: null });
    const result = await harness.execute();
    expect(result.ok).toBe(false);
    expect(result.ok ? null : result.error.code).toBe("VALIDATION");
    expect(harness.intent.status).toBe("CREATED");
  });

  test("expires an intent and schedules cleanup without attaching", async () => {
    const harness = makeHarness({
      intent: { expiresAt: new Date("2026-07-25T23:59:59.000Z") },
    });
    const result = await harness.execute();
    expect(result.ok).toBe(false);
    expect(harness.intent.status).toBe("EXPIRED");
    expect(harness.events[0]?.payload.reason).toBe("upload_intent_expired");
  });

  test("returns the same attachment for an authenticated replay", async () => {
    const harness = makeHarness({
      intent: {
        status: "ATTACHED",
        assetId: "asset-existing",
        secureUrl: "https://res.cloudinary.com/test/image/upload/existing.png",
      },
    });
    const first = await harness.execute();
    const second = await harness.execute();
    expect(first).toEqual(second);
    expect(first.ok ? first.value.assetId : null).toBe("asset-existing");
    expect(harness.savedAssets).toHaveLength(0);
  });

  test("enforces the atomic submission image limit and schedules cleanup", async () => {
    const harness = makeHarness({ assetWithinLimit: false });
    const result = await harness.execute();
    expect(result.ok).toBe(false);
    expect(harness.intent.status).toBe("REJECTED");
    expect(harness.events[0]?.payload.reason).toBe("submission_image_limit");
    expect(harness.savedAssets).toHaveLength(0);
  });

  test("does not attach an intent to a submission hidden by tenant RLS", async () => {
    const harness = makeHarness({ submissionVisible: false });
    const result = await harness.execute();
    expect(result.ok).toBe(false);
    expect(result.ok ? null : result.error.code).toBe("NOT_FOUND");
    expect(harness.savedAssets).toHaveLength(0);
  });
});

const USER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ORG_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const INTENT_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const SUBMISSION_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const TEAM_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const PUBLIC_ID = "orgs/org/submissions/sub/intent";
const NOW = new Date("2026-07-26T00:00:00.000Z");

function makeHarness(options?: {
  intent?: Partial<MediaUploadIntentRecord>;
  resource?: StoredImage | null;
  assetWithinLimit?: boolean;
  submissionVisible?: boolean;
}) {
  let intent: MediaUploadIntentRecord = {
    id: INTENT_ID,
    orgId: ORG_ID,
    challengeId: null,
    userId: USER_ID,
    purpose: "SUBMISSION_SCREENSHOT",
    targetEntityType: "Submission",
    targetEntityId: SUBMISSION_ID,
    cloudinaryPublicId: PUBLIC_ID,
    allowedFormats: ["png", "jpeg", "webp"],
    maximumBytes: 2_000_000,
    maximumWidth: 1920,
    maximumHeight: 1080,
    expiresAt: new Date("2026-07-26T00:05:00.000Z"),
    completedAt: null,
    attachedAt: null,
    status: "CREATED",
    secureUrl: null,
    width: null,
    height: null,
    bytes: null,
    format: null,
    assetId: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...options?.intent,
  };
  const events: DomainEvent[] = [];
  const savedAssets: Array<{ id: string }> = [];
  const defaultResource: StoredImage = {
    publicId: PUBLIC_ID,
    secureUrl: "https://res.cloudinary.com/test/image/upload/x.png",
    width: 640,
    height: 480,
    bytes: 100_000,
    format: "png",
  };

  const intents: MediaUploadIntentStore = {
    save: async (record) => {
      intent = record;
    },
    findById: async () => intent,
    findByIdForUpdate: async () => intent,
    findByPublicId: async () => intent,
  };
  const submission = Submission.create({
    id: SUBMISSION_ID,
    orgId: ORG_ID,
    challengeId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
    teamId: TEAM_ID,
    trackId: null,
    roundId: null,
    title: "Submission",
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
    createdAt: NOW,
    updatedAt: NOW,
  });
  const submissions: SubmissionRepository = {
    findById: async () =>
      options?.submissionVisible === false ? null : submission,
    findByTeam: async () => submission,
    save: async () => unexpected(),
    saveRevision: async () => unexpected(),
    findRevision: async () => null,
    listByChallenge: async () => ({ items: [], nextCursor: null }),
    countAssets: async () => savedAssets.length,
    saveAsset: async () => unexpected(),
    trySaveAssetWithinLimit: async (asset) => {
      if (options?.assetWithinLimit === false) return false;
      savedAssets.push({ id: asset.id });
      return true;
    },
    findAsset: async () => null,
    deleteAsset: async () => unexpected(),
    listAssets: async () => [],
  };
  const teams: TeamRepository = {
    findById: async () => unexpected(),
    save: async () => unexpected(),
    updateIfVersion: async () => unexpected(),
    listByChallenge: async () => ({ items: [], nextCursor: null }),
    countMembers: async () => 1,
    tryAddMember: async () => true,
    findMembership: async () =>
      TeamMembership.create({
        id: "11111111-1111-4111-8111-111111111111",
        orgId: ORG_ID,
        teamId: TEAM_ID,
        participantId: "22222222-2222-4222-8222-222222222222",
        participantUserId: USER_ID,
        role: "MEMBER",
        status: "ACTIVE",
        version: 1,
        joinedAt: NOW,
        leftAt: null,
        createdAt: NOW,
      }),
    listMemberships: async () => [],
    transferLead: async () => false,
    markMembershipLeft: async () => undefined,
    markMembershipRemoved: async () => undefined,
    findUserTeamInChallenge: async () => null,
    hasSubmission: async () => false,
  };
  const images: ImageStorage = {
    delete: async () => unexpected(),
    createSignedUpload: () => unexpected(),
    verifyUploadResponseSignature: () => true,
    fetchAndVerifyResource: async () =>
      options && "resource" in options ? (options.resource ?? null) : defaultResource,
  };
  const publisher: EventPublisher = {
    publish: async (event) => {
      events.push(event);
    },
    publishMany: async (batch) => {
      events.push(...batch);
    },
  };
  const uow: UnitOfWork = {
    run: async (_context, work) => work({} as Transaction),
    execute: async (_context, work) => work({} as Transaction),
  };
  const useCase = new CompleteMediaUploadUseCase(
    intents,
    submissions,
    teams,
    images,
    publisher,
    uow,
    { now: () => NOW },
    { generate: () => "asset-new" },
  );

  return {
    get intent() {
      return intent;
    },
    events,
    savedAssets,
    execute: (override?: { publicId?: string }) =>
      useCase.execute({
        actorUserId: USER_ID,
        intentId: INTENT_ID,
        publicId: override?.publicId ?? PUBLIC_ID,
        version: 1,
        signature: "a".repeat(40),
      }),
  };
}
