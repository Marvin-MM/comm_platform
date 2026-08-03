export const UNIVERSAL_SCENARIOS = [
  "happy_path",
  "no_session",
  "invalid_or_revoked_session",
  "insufficient_capability",
  "cross_tenant_access",
  "cross_user_access",
  "public_private_visibility",
  "invalid_input",
  "boundary_values",
  "duplicate_retry",
  "idempotency_same_payload",
  "idempotency_different_payload",
  "concurrent_execution",
  "exact_time_boundary",
  "rate_limit_enforcement",
  "audit_correctness",
  "audit_rollback",
  "outbox_correctness",
  "worker_retry",
  "worker_duplicate_delivery",
  "cache_invalidation",
  "secret_redaction",
  "serialization_retry",
  "optimistic_version_conflict",
] as const;

export type UniversalScenario = (typeof UNIVERSAL_SCENARIOS)[number];
export type OperationAccess =
  | "PUBLIC"
  | "OPTIONAL_SESSION"
  | "AUTHENTICATED"
  | "PLATFORM";
export type OperationScope = "PUBLIC" | "SELF" | "ORGANIZATION" | "CHALLENGE" | "PLATFORM";
export type OperationEffect = "READ" | "TRANSACTIONAL_WRITE" | "AUTH_WRITE" | "SUBSCRIPTION";

export interface OperationCoverage {
  readonly access: OperationAccess;
  readonly scope: OperationScope;
  readonly effect: OperationEffect;
  readonly owner: string;
  readonly traits?: ReadonlyArray<
    | "AUDIT"
    | "OUTBOX"
    | "CACHE"
    | "RATE_LIMIT"
    | "IDEMPOTENT"
    | "CONTENTION"
    | "TIME_BOUNDARY"
    | "VERSIONED"
    | "SECRET"
  >;
}

const publicQueries = [
  "_health",
  "announcements",
  "challenge",
  "challengeOperationalPhase",
  "challengeRegistrationConfiguration",
  "challengeRounds",
  "challengeFaqs",
  "challengePrizes",
  "challengeTracks",
  "matchmakingPosts",
  "publicChallengeBySlug",
  "publicChallenges",
  "publicOrganization",
  "publicOrganizations",
  "publicUser",
  "publishedResultSnapshot",
  "submissionsForChallenge",
  "teamsForChallenge",
] as const;

const optionalSessionQueries = [
  "me",
  "myChallengeRegistrations",
  "myLoginMethods",
  "myMemberships",
  "mySessions",
  "myNotifications",
  "mySupportTickets",
  "savedChallenges",
  "unreadNotificationCount",
] as const;

const platformQueries = [
  "allSupportTickets",
  "pendingOrganizations",
  "platformAuditLog",
] as const;

const authenticatedQueries = [
  "auditLog",
  "challengeBySlug",
  "challengeDeadlineChangePreview",
  "challengeParticipants",
  "challengePublishReadiness",
  "challengeRegistrations",
  "challengeScorecards",
  "checkInvitationCode",
  "exportJobStatus",
  "invitationCodes",
  "judgeAssignments",
  "judgingPolicy",
  "leaderboard",
  "myJudgeAssignments",
  "myScorecards",
  "myWork",
  "orgChallenges",
  "orgDashboard",
  "organization",
  "organizationMembers",
  "pendingDirectInvitations",
  "prepareResults",
  "resultSnapshot",
  "resultSnapshotVersions",
  "rubric",
  "scorecard",
  "submissionAssets",
  "submissionReceipt",
  "teamInvitations",
  "teamJoinRequests",
  "teamRoster",
  "teamSubmission",
] as const;

const publicMutations = [
  "_ping",
  "completePasswordResetWithGrant",
  "initiateOAuth",
  "login",
  "register",
  "requestEmailVerificationCode",
  "requestPasswordResetCode",
  "verifyEmailCode",
  "verifyPasswordResetCode",
] as const;

const platformMutations = [
  "activateOrganization",
  "adminRevokeUserSessions",
  "closeOrganization",
  "pseudonymizeUser",
  "rejectOrganization",
  "suspendOrganization",
  "updateSupportTicketStatus",
] as const;

const authenticatedMutations = [
  "acceptDirectInvitation",
  "activateJudgingPolicy",
  "activateRubric",
  "archiveChallenge",
  "assignJudge",
  "changeMemberRole",
  "cancelAccountDeletion",
  "changePassword",
  "completeMediaUpload",
  "confirmEmailChange",
  "configureChallengeRegistration",
  "confirmJudgeNoConflict",
  "createAnnouncement",
  "createChallenge",
  "createChallengeRound",
  "createChallengeTrack",
  "createInvitationCode",
  "createMediaUploadIntent",
  "createSubmission",
  "createTeam",
  "createTeamInvitation",
  "deleteChallengeFaq",
  "deleteChallengePrize",
  "markAllNotificationsRead",
  "markNotificationRead",
  "saveChallenge",
  "unsaveChallenge",
  "upsertChallengeFaq",
  "upsertChallengePrize",
  "decideChallengeRegistration",
  "decideTeamJoinRequest",
  "declareJudgeConflict",
  "defineJudgingPolicy",
  "defineRubric",
  "deleteAnnouncement",
  "deleteChallengeRound",
  "deleteChallengeTrack",
  "exportPostEventData",
  "finalizeSubmission",
  "leaveOrganization",
  "leaveTeam",
  "linkOAuthProvider",
  "logout",
  "logoutAll",
  "postMatchmakingListing",
  "publishChallenge",
  "publishResultSnapshot",
  "publishResults",
  "pushChallengeDeadline",
  "redeemInvitationCode",
  "registerForChallenge",
  "registerOrganization",
  "removeMember",
  "removeSubmissionImage",
  "removeTeamMember",
  "reopenScorecard",
  "reopenSubmission",
  "requestAccountDeletion",
  "requestEmailChange",
  "requestToJoinTeam",
  "respondToTeamInvitation",
  "revokeDirectInvitation",
  "revokeInvitationCode",
  "revokeSession",
  "revokeTeamInvitation",
  "sendDirectInvitation",
  "setLastUsedOrganization",
  "setTeamRosterLock",
  "submitScore",
  "submitScorecard",
  "submitSupportTicket",
  "transferTeamLead",
  "updateAnnouncement",
  "updateChallenge",
  "updateChallengeRound",
  "updateChallengeTrack",
  "unlinkOAuthProvider",
  "updateOrganization",
  "updateProfile",
  "updateSubmission",
  "withdrawChallengeRegistration",
  "withdrawMatchmakingListing",
  "withdrawTeamJoinRequest",
] as const;

const authWriteNames = new Set<string>([
  "adminRevokeUserSessions",
  "cancelAccountDeletion",
  "changePassword",
  "completePasswordResetWithGrant",
  "pseudonymizeUser",
  "requestAccountDeletion",
  "confirmEmailChange",
  "initiateOAuth",
  "linkOAuthProvider",
  "login",
  "logout",
  "logoutAll",
  "register",
  "requestEmailChange",
  "requestEmailVerificationCode",
  "requestPasswordResetCode",
  "revokeSession",
  "setLastUsedOrganization",
  "unlinkOAuthProvider",
  "verifyEmailCode",
  "verifyPasswordResetCode",
]);

const platformNames = new Set<string>([
  ...platformQueries,
  ...platformMutations,
]);

const selfNames = new Set<string>([
  ...optionalSessionQueries,
  "acceptDirectInvitation",
  "cancelAccountDeletion",
  "changePassword",
  "completeMediaUpload",
  "confirmEmailChange",
  "createMediaUploadIntent",
  "leaveOrganization",
  "linkOAuthProvider",
  "logout",
  "logoutAll",
  "requestEmailChange",
  "revokeSession",
  "unlinkOAuthProvider",
  "myJudgeAssignments",
  "myWork",
  "pendingDirectInvitations",
  "registerForChallenge",
  "registerOrganization",
  "setLastUsedOrganization",
  "submitSupportTicket",
  "updateProfile",
  "withdrawChallengeRegistration",
]);

const challengeNames = new Set<string>([
  "activateJudgingPolicy",
  "activateRubric",
  "announcements",
  "archiveChallenge",
  "assignJudge",
  "challenge",
  "challengeBySlug",
  "challengeOperationalPhase",
  "challengeParticipants",
  "challengePublishReadiness",
  "challengeRegistrationConfiguration",
  "challengeRealtime",
  "challengeRegistrations",
  "challengeRounds",
  "challengeScorecards",
  "challengeTracks",
  "createAnnouncement",
  "configureChallengeRegistration",
  "confirmJudgeNoConflict",
  "createChallengeRound",
  "createChallengeTrack",
  "createMediaUploadIntent",
  "createSubmission",
  "createTeam",
  "createTeamInvitation",
  "deleteChallengeFaq",
  "deleteChallengePrize",
  "markAllNotificationsRead",
  "markNotificationRead",
  "saveChallenge",
  "unsaveChallenge",
  "upsertChallengeFaq",
  "upsertChallengePrize",
  "decideChallengeRegistration",
  "decideTeamJoinRequest",
  "declareJudgeConflict",
  "defineJudgingPolicy",
  "defineRubric",
  "deleteAnnouncement",
  "deleteChallengeRound",
  "deleteChallengeTrack",
  "finalizeSubmission",
  "judgeAssignments",
  "judgingPolicy",
  "leaderboard",
  "matchmakingPosts",
  "orgChallenges",
  "postMatchmakingListing",
  "publishChallenge",
  "publishResultSnapshot",
  "publishResults",
  "prepareResults",
  "publishedResultSnapshot",
  "pushChallengeDeadline",
  "removeSubmissionImage",
  "removeTeamMember",
  "reopenScorecard",
  "reopenSubmission",
  "requestToJoinTeam",
  "respondToTeamInvitation",
  "resultSnapshot",
  "resultSnapshotVersions",
  "revokeTeamInvitation",
  "rubric",
  "scorecard",
  "submissionAssets",
  "submissionReceipt",
  "submissionsForChallenge",
  "submitScore",
  "submitScorecard",
  "teamInvitations",
  "teamJoinRequests",
  "teamRoster",
  "teamSubmission",
  "teamsForChallenge",
  "setTeamRosterLock",
  "transferTeamLead",
  "updateAnnouncement",
  "updateChallenge",
  "updateChallengeRound",
  "updateChallengeTrack",
  "updateSubmission",
  "withdrawMatchmakingListing",
  "withdrawTeamJoinRequest",
]);

const traitsByName: Readonly<Record<string, OperationCoverage["traits"]>> = {
  requestEmailVerificationCode: ["RATE_LIMIT", "OUTBOX", "SECRET", "IDEMPOTENT"],
  requestPasswordResetCode: ["RATE_LIMIT", "OUTBOX", "SECRET", "IDEMPOTENT"],
  verifyEmailCode: ["RATE_LIMIT", "CONTENTION", "SECRET"],
  verifyPasswordResetCode: ["RATE_LIMIT", "CONTENTION", "SECRET"],
  completePasswordResetWithGrant: ["CONTENTION", "AUDIT", "OUTBOX", "SECRET"],
  changePassword: ["RATE_LIMIT", "AUDIT", "OUTBOX", "SECRET"],
  requestEmailChange: ["RATE_LIMIT", "AUDIT", "OUTBOX", "SECRET", "IDEMPOTENT"],
  confirmEmailChange: ["RATE_LIMIT", "CONTENTION", "AUDIT", "OUTBOX", "SECRET"],
  revokeSession: ["AUDIT", "IDEMPOTENT"],
  adminRevokeUserSessions: ["AUDIT", "IDEMPOTENT"],
  linkOAuthProvider: ["AUDIT", "SECRET"],
  defineJudgingPolicy: ["AUDIT", "VERSIONED", "IDEMPOTENT"],
  activateJudgingPolicy: ["AUDIT", "VERSIONED", "CONTENTION"],
  requestAccountDeletion: ["AUDIT", "OUTBOX", "IDEMPOTENT", "SECRET"],
  cancelAccountDeletion: ["AUDIT", "IDEMPOTENT"],
  pseudonymizeUser: ["AUDIT", "IDEMPOTENT", "SECRET"],
  closeOrganization: ["AUDIT", "OUTBOX", "CACHE", "IDEMPOTENT"],
  unlinkOAuthProvider: ["AUDIT", "CONTENTION"],
  createTeamInvitation: ["AUDIT", "OUTBOX", "SECRET"],
  respondToTeamInvitation: ["AUDIT", "OUTBOX", "CONTENTION", "IDEMPOTENT"],
  decideTeamJoinRequest: ["AUDIT", "OUTBOX", "CONTENTION", "IDEMPOTENT"],
  finalizeSubmission: ["AUDIT", "OUTBOX", "CONTENTION", "TIME_BOUNDARY", "VERSIONED"],
  pushChallengeDeadline: ["AUDIT", "OUTBOX", "CACHE", "CONTENTION", "TIME_BOUNDARY", "VERSIONED"],
  submitScore: ["OUTBOX", "CONTENTION", "VERSIONED"],
  submitScorecard: ["AUDIT", "OUTBOX", "CONTENTION", "VERSIONED"],
  reopenScorecard: ["AUDIT", "OUTBOX", "VERSIONED"],
  publishResultSnapshot: ["AUDIT", "OUTBOX", "CACHE", "CONTENTION", "IDEMPOTENT"],
  publishResults: ["AUDIT", "OUTBOX", "CACHE", "CONTENTION", "IDEMPOTENT"],
  activateOrganization: ["AUDIT", "OUTBOX", "CACHE", "IDEMPOTENT"],
  rejectOrganization: ["AUDIT", "OUTBOX", "CACHE", "IDEMPOTENT"],
  suspendOrganization: ["AUDIT", "OUTBOX", "CACHE", "IDEMPOTENT"],
  sendDirectInvitation: ["OUTBOX", "SECRET"],
  configureChallengeRegistration: ["AUDIT", "OUTBOX", "CACHE", "VERSIONED"],
  createChallengeRound: [
    "AUDIT",
    "OUTBOX",
    "CONTENTION",
    "TIME_BOUNDARY",
    "VERSIONED",
  ],
  updateChallengeRound: [
    "AUDIT",
    "OUTBOX",
    "CONTENTION",
    "TIME_BOUNDARY",
    "VERSIONED",
  ],
  deleteChallengeRound: ["AUDIT", "OUTBOX", "CONTENTION", "VERSIONED"],
  declareJudgeConflict: ["AUDIT", "OUTBOX", "IDEMPOTENT"],
  confirmJudgeNoConflict: ["AUDIT", "OUTBOX", "IDEMPOTENT"],
  setTeamRosterLock: ["AUDIT", "OUTBOX", "CONTENTION", "VERSIONED"],
};

function ownerFor(name: string, scope: OperationScope): string {
  if (name.includes("Team") || name.includes("team")) {
    return "test/integration/team.capacity.concurrency.test.ts";
  }
  if (
    name.includes("Score") ||
    name.includes("Judge") ||
    name.includes("Rubric") ||
    name.includes("Result") ||
    name === "leaderboard"
  ) {
    return "test/integration/judging.score-upsert.concurrency.test.ts";
  }
  if (
    name.includes("Verification") ||
    name.includes("PasswordReset") ||
    name === "login" ||
    name === "register"
  ) {
    return "test/integration/auth-code-delivery.integration.test.ts";
  }
  if (scope === "ORGANIZATION" || scope === "PLATFORM") {
    return "scripts/smoke-admin-gaps.ts";
  }
  if (scope === "CHALLENGE") {
    return "scripts/smoke-productize.ts";
  }
  return "test/e2e/graphql-schema.e2e.test.ts";
}

function operation(
  root: "Query" | "Mutation" | "Subscription",
  name: string,
  access: OperationAccess,
): readonly [string, OperationCoverage] {
  const scope: OperationScope = platformNames.has(name)
    ? "PLATFORM"
    : selfNames.has(name)
      ? "SELF"
      : challengeNames.has(name)
        ? "CHALLENGE"
        : access === "PUBLIC"
          ? "PUBLIC"
          : "ORGANIZATION";
  const effect: OperationEffect =
    root === "Subscription"
      ? "SUBSCRIPTION"
      : root === "Query"
        ? "READ"
        : authWriteNames.has(name)
          ? "AUTH_WRITE"
          : "TRANSACTIONAL_WRITE";
  return [
    `${root}.${name}`,
    {
      access,
      scope,
      effect,
      owner: ownerFor(name, scope),
      traits: traitsByName[name] ?? [],
    },
  ] as const;
}

export const GRAPHQL_OPERATION_COVERAGE: Readonly<Record<string, OperationCoverage>> =
  Object.fromEntries([
    ...publicQueries.map((name) => operation("Query", name, "PUBLIC")),
    ...optionalSessionQueries.map((name) =>
      operation("Query", name, "OPTIONAL_SESSION"),
    ),
    ...authenticatedQueries.map((name) =>
      operation("Query", name, "AUTHENTICATED"),
    ),
    ...platformQueries.map((name) => operation("Query", name, "PLATFORM")),
    ...publicMutations.map((name) => operation("Mutation", name, "PUBLIC")),
    ...authenticatedMutations.map((name) =>
      operation("Mutation", name, "AUTHENTICATED"),
    ),
    ...platformMutations.map((name) =>
      operation("Mutation", name, "PLATFORM"),
    ),
    operation("Subscription", "_heartbeat", "PUBLIC"),
    operation("Subscription", "challengeRealtime", "PUBLIC"),
  ]);

export interface ScenarioDisposition {
  readonly applicable: boolean;
  readonly enforcedBy: string;
  readonly rationale: string;
}

export function scenarioMatrix(
  coverage: OperationCoverage,
): Readonly<Record<UniversalScenario, ScenarioDisposition>> {
  const traits = new Set(coverage.traits ?? []);
  const write = coverage.effect === "TRANSACTIONAL_WRITE" || coverage.effect === "AUTH_WRITE";
  const protectedOperation =
    coverage.access === "AUTHENTICATED" || coverage.access === "PLATFORM";
  const scoped = coverage.scope === "ORGANIZATION" || coverage.scope === "CHALLENGE";

  const applicable = (value: boolean, rationale: string, enforcedBy = coverage.owner) => ({
    applicable: value,
    enforcedBy,
    rationale,
  });

  return {
    happy_path: applicable(true, "Every operation has an executable contract owner."),
    no_session: applicable(
      protectedOperation,
      protectedOperation ? "Protected operation." : "Public or soft-auth operation.",
      "test/contract/graphql-operation-matrix.contract.test.ts",
    ),
    invalid_or_revoked_session: applicable(
      protectedOperation,
      protectedOperation ? "Session-backed operation." : "No session is required.",
      "test/e2e/graphql-operation-security.e2e.test.ts",
    ),
    insufficient_capability: applicable(
      protectedOperation && coverage.scope !== "SELF",
      "Capability checks apply to protected non-self resources.",
      "test/unit/application/authorization/CapabilityPolicy.test.ts",
    ),
    cross_tenant_access: applicable(
      scoped,
      "Only tenant- or challenge-scoped operations have a tenant boundary.",
      "test/integration/rls.org.isolation.test.ts",
    ),
    cross_user_access: applicable(
      coverage.scope === "SELF" || coverage.scope === "CHALLENGE",
      "Self-owned and challenge relationship data has a user boundary.",
      "test/rls/table-coverage.rls.test.ts",
    ),
    public_private_visibility: applicable(
      coverage.access === "PUBLIC" || scoped,
      "Public projections and scoped resources have visibility variants.",
      "test/contract/graphql-remediation.contract.test.ts",
    ),
    invalid_input: applicable(
      true,
      "GraphQL and Zod validate every operation input.",
      "test/e2e/graphql-operation-security.e2e.test.ts",
    ),
    boundary_values: applicable(true, "Schema/domain boundaries are operation-owned."),
    duplicate_retry: applicable(
      write,
      "Writes must define duplicate behavior.",
      traits.has("CONTENTION")
        ? coverage.owner
        : "test/integration/outbox.dispatch.integration.test.ts",
    ),
    idempotency_same_payload: applicable(
      traits.has("IDEMPOTENT"),
      "Only operations with an idempotent contract accept repeat success.",
    ),
    idempotency_different_payload: applicable(
      traits.has("IDEMPOTENT"),
      "Idempotent operations must reject conflicting reuse.",
    ),
    concurrent_execution: applicable(
      traits.has("CONTENTION"),
      "Only race-sensitive invariants require a contention test.",
    ),
    exact_time_boundary: applicable(
      traits.has("TIME_BOUNDARY"),
      "Only schedule/deadline operations have exact-time semantics.",
    ),
    rate_limit_enforcement: applicable(
      traits.has("RATE_LIMIT"),
      "Only abuse-sensitive public credential operations are rate limited.",
      "test/integration/auth-code-delivery.integration.test.ts",
    ),
    audit_correctness: applicable(traits.has("AUDIT"), "Audited business action."),
    audit_rollback: applicable(traits.has("AUDIT"), "Audit shares the business transaction."),
    outbox_correctness: applicable(traits.has("OUTBOX"), "Operation emits an outbox event."),
    worker_retry: applicable(
      traits.has("OUTBOX"),
      "Outbox-backed effects are delivered by retrying workers.",
      "test/integration/outbox.dispatch.integration.test.ts",
    ),
    worker_duplicate_delivery: applicable(
      traits.has("OUTBOX"),
      "Outbox-backed effects use deterministic job IDs.",
      "test/load/outbox-dedup.load.test.ts",
    ),
    cache_invalidation: applicable(traits.has("CACHE"), "Operation changes cached public state."),
    secret_redaction: applicable(
      traits.has("SECRET") || coverage.effect === "AUTH_WRITE",
      "Credential-bearing operation.",
      "test/security/graphql-errors.security.test.ts",
    ),
    serialization_retry: applicable(
      traits.has("CONTENTION"),
      "Race-sensitive writes execute through the retrying Unit of Work.",
      "test/integration/team.capacity.concurrency.test.ts",
    ),
    optimistic_version_conflict: applicable(
      traits.has("VERSIONED"),
      "Operation exposes an integer version contract.",
    ),
  };
}
