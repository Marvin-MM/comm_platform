/**
 * Tenant-safe query key factory. Never construct ad-hoc keys in components.
 * Org-scoped keys always include verified orgId.
 */
export const queryKeys = {
  health: ["health"] as const,
  session: {
    me: ["session", "me"] as const,
    myMemberships: ["session", "myMemberships"] as const,
  },
  me: ["session", "me"] as const,
  myMemberships: ["session", "myMemberships"] as const,
  publicUser: (id: string) => ["public", "user", id] as const,
  myWork: ["myWork"] as const,
  myOrganizations: ["myOrganizations"] as const,
  myRegistrations: ["myRegistrations"] as const,

  publicOrganizations: (filters: Record<string, unknown>) =>
    ["public", "organizations", filters] as const,
  publicOrganization: (orgSlug: string) =>
    ["public", "organization", orgSlug] as const,
  publicChallenges: (filters: Record<string, unknown>) =>
    ["public", "challenges", filters] as const,
  publicChallenge: (orgSlug: string, challengeSlug: string) =>
    ["public", "challenge", orgSlug, challengeSlug] as const,
  publicResults: (challengeId: string) =>
    ["public", "results", challengeId] as const,
  publicChallengeBySlug: (orgSlug: string, challengeSlug: string) =>
    ["public", "challenge", orgSlug, challengeSlug] as const,

  organization: (orgId: string) => ["org", orgId, "detail"] as const,
  organizationMembers: (orgId: string, filters: Record<string, unknown> = {}) =>
    ["org", orgId, "members", filters] as const,
  organizationChallenges: (
    orgId: string,
    filters: Record<string, unknown> = {}
  ) => ["org", orgId, "challenges", filters] as const,
  organizationAnnouncements: (
    orgId: string,
    filters: Record<string, unknown> = {}
  ) => ["org", orgId, "announcements", filters] as const,
  organizationAudit: (orgId: string, filters: Record<string, unknown> = {}) =>
    ["org", orgId, "audit", filters] as const,
  organizationAnalytics: (orgId: string) =>
    ["org", orgId, "analytics"] as const,
  organizationDashboard: (orgId: string) =>
    ["org", orgId, "dashboard"] as const,
  orgDashboard: (orgId: string) => ["org", orgId, "dashboard"] as const,

  challenge: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId] as const,
  challengeBySlug: (orgId: string, slug: string) =>
    ["org", orgId, "challengeBySlug", slug] as const,
  challengeRegistrations: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "registrations"] as const,
  challengeRegistrationConfiguration: (challengeId: string) =>
    ["challenge", challengeId, "registration-configuration"] as const,
  challengePublishReadiness: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "publish-readiness"] as const,
  challengeParticipants: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "participants"] as const,
  challengeRounds: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "rounds"] as const,
  challengePhase: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "phase"] as const,
  challengeTeams: (
    orgId: string,
    challengeId: string,
    cursor?: string | null
  ) =>
    ["org", orgId, "challenge", challengeId, "teams", cursor ?? null] as const,
  challengeMatchmaking: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "matchmaking"] as const,
  challengeSubmissions: (
    orgId: string,
    challengeId: string,
    cursor?: string | null
  ) =>
    [
      "org",
      orgId,
      "challenge",
      challengeId,
      "submissions",
      cursor ?? null,
    ] as const,
  challengeRubric: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "rubric"] as const,
  challengeJudges: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "judges"] as const,
  myJudgeAssignments: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "myJudges"] as const,
  myScorecards: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "myScorecards"] as const,
  challengeScorecards: (
    orgId: string,
    challengeId: string,
    submissionId?: string | null
  ) =>
    [
      "org",
      orgId,
      "challenge",
      challengeId,
      "scorecards",
      submissionId ?? null,
    ] as const,
  challengeTracks: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "tracks"] as const,
  challengeLeaderboard: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "leaderboard"] as const,
  challengeResults: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "results"] as const,
  resultPreparation: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "resultPreparation"] as const,
  resultSnapshotVersions: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "resultVersions"] as const,
  resultSnapshot: (orgId: string, snapshotId: string) =>
    ["org", orgId, "resultSnapshot", snapshotId] as const,
  submissionReceipt: (
    orgId: string,
    submissionId: string,
    revisionNumber?: number | null
  ) =>
    [
      "org",
      orgId,
      "submission",
      submissionId,
      "receipt",
      revisionNumber ?? null,
    ] as const,
  submissionAssets: (orgId: string, submissionId: string) =>
    ["org", orgId, "submission", submissionId, "assets"] as const,
  exportJob: (exportId: string) => ["exportJob", exportId] as const,
  supportMine: (cursor?: string | null) =>
    ["support", "mine", cursor ?? null] as const,
  supportAll: (cursor?: string | null) =>
    ["support", "all", cursor ?? null] as const,
  platformAudit: (cursor?: string | null) =>
    ["platform", "audit", cursor ?? null] as const,
  pendingOrganizations: (cursor?: string | null) =>
    ["platform", "pendingOrgs", cursor ?? null] as const,

  // Bounded-context aliases retained for workflow readability. They all resolve
  // to the same tenant-scoped hierarchy and must not be independently changed.
  orgChallenges: (orgId: string, cursor?: string | null) =>
    ["org", orgId, "challenges", { cursor: cursor ?? null }] as const,
  invitationCodes: (orgId: string, cursor?: string | null) =>
    ["org", orgId, "invitationCodes", cursor ?? null] as const,
  pendingDirectInvitations: (orgId: string, cursor?: string | null) =>
    ["org", orgId, "directInvitations", cursor ?? null] as const,
  checkInvitationCode: (code: string) =>
    ["public", "invitationCode", code] as const,
  teams: (orgId: string, challengeId: string, cursor?: string | null) =>
    ["org", orgId, "challenge", challengeId, "teams", cursor ?? null] as const,
  teamInvitations: (orgId: string, teamId: string) =>
    ["org", orgId, "team", teamId, "invitations"] as const,
  teamJoinRequests: (orgId: string, teamId: string) =>
    ["org", orgId, "team", teamId, "joinRequests"] as const,
  teamRoster: (orgId: string, teamId: string) =>
    ["org", orgId, "team", teamId, "roster"] as const,
  teamSubmission: (orgId: string, teamId: string) =>
    ["org", orgId, "team", teamId, "submission"] as const,
  submissions: (orgId: string, challengeId: string, cursor?: string | null) =>
    [
      "org",
      orgId,
      "challenge",
      challengeId,
      "submissions",
      cursor ?? null,
    ] as const,
  leaderboard: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "leaderboard"] as const,
  announcements: (
    orgId: string,
    challengeId?: string | null,
    cursor?: string | null
  ) =>
    [
      "org",
      orgId,
      "announcements",
      challengeId ?? null,
      cursor ?? null,
    ] as const,
  mySupportTickets: (cursor?: string | null) =>
    ["support", "mine", cursor ?? null] as const,
  auditLog: (orgId: string, cursor?: string | null) =>
    ["org", orgId, "audit", cursor ?? null] as const,
  platformAuditLog: (cursor?: string | null) =>
    ["platform", "audit", cursor ?? null] as const,
  matchmaking: (orgId: string, challengeId: string, cursor?: string | null) =>
    [
      "org",
      orgId,
      "challenge",
      challengeId,
      "matchmaking",
      cursor ?? null,
    ] as const,
  allSupportTickets: (cursor?: string | null) =>
    ["support", "all", cursor ?? null] as const,
  rubric: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "rubric"] as const,
  judgeAssignments: (orgId: string, challengeId: string) =>
    ["org", orgId, "challenge", challengeId, "judges"] as const,

  // ─── Account security (§18.6) ────────────────────────────────────────────
  // Under "session" so logout clears them: a device list and a set of linked providers are
  // facts about the account that must not survive into the next person's session.
  mySessions: () => ["session", "devices"] as const,
  myLoginMethods: () => ["session", "loginMethods"] as const,

  // ─── Notifications (§16) ─────────────────────────────────────────────────
  // The feed and the badge are separate keys on purpose. The badge is read on every
  // authenticated page; tying it to a paginated feed key would refetch a page of rows to
  // render a number, and would invalidate the badge whenever the feed scrolled.
  notifications: (filters: {
    after?: string | null;
    unreadOnly?: boolean;
    category?: string | null;
  }) =>
    [
      "notifications",
      "feed",
      filters.after ?? null,
      filters.unreadOnly ?? false,
      filters.category ?? null,
    ] as const,
  unreadNotificationCount: () => ["notifications", "unreadCount"] as const,

  // ─── Discover (§15.2) ────────────────────────────────────────────────────
  savedChallenges: (after: string | null) =>
    ["savedChallenges", after ?? null] as const,

  // ─── Public challenge content (§17.4) ────────────────────────────────────
  // Keyed by challenge alone, under the public namespace: visibility is decided by RLS, and
  // the same prize list is served to a visitor and to a member.
  challengePrizes: (challengeId: string) =>
    ["public", "challenge", challengeId, "prizes"] as const,
  challengeFaqs: (challengeId: string) =>
    ["public", "challenge", challengeId, "faqs"] as const,

  // ─── Judging policy (§26.2) ──────────────────────────────────────────────
  judgingPolicy: (orgId: string, challengeId: string, roundId: string | null) =>
    ["org", orgId, "challenge", challengeId, "judgingPolicy", roundId ?? null] as const,

  // ─── Deadline change preview (§21.3) ─────────────────────────────────────
  // The proposed deadline is part of the key: a preview of one date must never be served
  // from cache when the organizer has typed a different one.
  deadlineChangePreview: (
    orgId: string,
    challengeId: string,
    newDeadline: string,
  ) =>
    ["org", orgId, "challenge", challengeId, "deadlinePreview", newDeadline] as const,
} as const

/**
 * Root segment of every organization-scoped key, so callers never build `["org", orgId]` by
 * hand. Invalidating or removing this prefix reaches every challenge, team, submission,
 * rubric and audit key under the tenant.
 */
export const organizationScope = (orgId: string) => ["org", orgId] as const;

/**
 * Prefixes cleared on logout.
 *
 * Public catalogue data is deliberately absent: it is identical for every visitor, it is what
 * the user lands on after signing out, and discarding it makes the post-logout page refetch
 * everything it already had. What must go is anything scoped to the person or a tenant.
 */
export const PRIVATE_QUERY_PREFIXES = [
  "session",
  "myWork",
  "myOrganizations",
  "myRegistrations",
  "org",
  "support",
  "platform",
  "exportJob",
  "notifications",
  "savedChallenges",
] as const

/**
 * Removes every private cache entry, leaving public catalogue data intact.
 *
 * Used in place of `queryClient.clear()` on logout. `clear()` is correct about safety but
 * throws away public data too, and — more importantly — it made the allowlist above dead
 * code, so it could drift from reality without anything noticing.
 */
export function clearPrivateQueries(client: {
  removeQueries: (filters: { queryKey: readonly unknown[] }) => void;
}): void {
  for (const prefix of PRIVATE_QUERY_PREFIXES) {
    client.removeQueries({ queryKey: [prefix] });
  }
}
