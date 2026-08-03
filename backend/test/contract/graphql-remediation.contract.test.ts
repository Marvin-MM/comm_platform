import { describe, expect, test } from "bun:test";
import { createSchema } from "../../src/interfaces/graphql/schema";

describe("GraphQL remediation contract", () => {
  test("exposes code-based auth operations and removes legacy token mutations", () => {
    const fields = createSchema().getMutationType()?.getFields() ?? {};

    expect(fields.requestEmailVerificationCode).toBeDefined();
    expect(fields.verifyEmailCode).toBeDefined();
    expect(fields.requestPasswordResetCode).toBeDefined();
    expect(fields.verifyPasswordResetCode).toBeDefined();
    expect(fields.completePasswordResetWithGrant).toBeDefined();

    expect(fields.verifyEmail).toBeUndefined();
    expect(fields.requestPasswordReset).toBeUndefined();
    expect(fields.completePasswordReset).toBeUndefined();
    expect(fields.switchActiveOrg).toBeUndefined();
    expect(fields.setLastUsedOrganization).toBeDefined();
  });

  test("deadline changes require an explicit reason", () => {
    const field = createSchema().getMutationType()?.getFields().pushChallengeDeadline;
    const reason = field?.args.find((arg) => arg.name === "reason");

    expect(String(reason?.type)).toBe("String!");
  });

  test("team roster and judging scorecard remediation operations are exposed", () => {
    const fields = createSchema().getMutationType()?.getFields() ?? {};

    expect(fields.transferTeamLead).toBeDefined();
    expect(fields.submitScorecard).toBeDefined();
    expect(fields.declareJudgeConflict).toBeDefined();
    expect(fields.activateRubric).toBeDefined();
    expect(fields.reopenScorecard).toBeDefined();
  });

  test("signed media completion replaces multipart byte upload", () => {
    const schema = createSchema();
    const fields = schema.getMutationType()?.getFields() ?? {};
    const completion = fields.completeMediaUpload;

    expect(completion).toBeDefined();
    expect(completion?.args.map((arg) => arg.name).sort()).toEqual([
      "intentId",
      "publicId",
      "signature",
      "version",
    ]);
    expect(fields.attachSubmissionImage).toBeUndefined();
    expect(schema.getType("File")).toBeUndefined();
  });

  test("distributed realtime hints expose monotonic sequence metadata", () => {
    const hint = createSchema().getType("RealtimeHint");
    if (!hint || !("getFields" in hint)) throw new Error("RealtimeHint missing");
    expect(String(hint.getFields().sequence?.type)).toBe("String!");
  });

  test("official results cannot be confused with the mutable leaderboard projection", () => {
    const leaderboardRow = createSchema().getType("LeaderboardRow");
    if (!leaderboardRow || !("getFields" in leaderboardRow)) {
      throw new Error("LeaderboardRow missing");
    }

    expect(leaderboardRow.getFields().published).toBeUndefined();
    expect(
      createSchema().getQueryType()?.getFields().publishedResultSnapshot,
    ).toBeDefined();
  });

  test("email verification challenge id remains nullable for enumeration resistance", () => {
    const schema = createSchema();
    const payload = schema.getType("EmailCodeRequestPayload");
    if (!payload || !("getFields" in payload)) {
      throw new Error("EmailCodeRequestPayload missing");
    }

    const challengeId = payload.getFields().challengeId;
    if (!challengeId) {
      throw new Error("EmailCodeRequestPayload.challengeId missing");
    }

    expect(String(challengeId.type)).toBe("ID");
    expect(String(payload.getFields().retryAfterSeconds?.type)).toBe("Int!");
    expect(String(payload.getFields().nextRequestAt?.type)).toBe("DateTime!");
    expect(
      String(schema.getMutationType()?.getFields().requestPasswordResetCode?.type),
    ).toBe("EmailCodeRequestPayload!");
  });

  test("exposes complete roster, draft discovery, and conflict acceptance contracts", () => {
    const schema = createSchema();
    const query = schema.getQueryType()?.getFields();
    const mutation = schema.getMutationType()?.getFields();
    expect(query?.teamRoster).toBeTruthy();
    expect(query?.teamSubmission).toBeTruthy();
    expect(mutation?.setTeamRosterLock).toBeTruthy();
    expect(mutation?.confirmJudgeNoConflict).toBeTruthy();

    const publicChallenges = query?.publicChallenges;
    const argumentNames = new Set(publicChallenges?.args.map((arg) => arg.name));
    for (const expected of [
      "tagsAny",
      "startsAfter",
      "startsBefore",
      "endsAfter",
      "endsBefore",
      "registrationOpenOnly",
      "submissionsOpenOnly",
    ]) {
      expect(argumentNames.has(expected)).toBe(true);
    }
  });
});
