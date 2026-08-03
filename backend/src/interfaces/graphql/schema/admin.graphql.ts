/**
 * Admin/judge/support surface that was missing from the frontend integration.
 * Complements remaining.graphql / challenge.graphql.
 */
export const adminTypeDefs = /* GraphQL */ `
  type RubricCriterion {
    id: ID!
    name: String!
    description: String
    minimumScore: Float!
    maxScore: Float!
    precision: Int!
    required: Boolean!
    weight: Float!
    sortOrder: Int!
  }

  type Rubric {
    id: ID!
    orgId: ID!
    challengeId: ID!
    roundId: ID!
    versionNumber: Int!
    status: String!
    name: String!
    activatedAt: DateTime
    criteria: [RubricCriterion!]!
    createdAt: DateTime!
  }

  type JudgeAssignment {
    id: ID!
    orgId: ID!
    challengeId: ID!
    userId: ID!
    submissionId: ID
    status: String!
    conflictStatus: String!
    conflictReason: String
    createdAt: DateTime!
  }

  type AuditLogEntry {
    id: ID!
    orgId: ID
    actorUserId: ID
    action: String!
    entityType: String!
    entityId: String!
    diff: JSON!
    createdAt: DateTime!
  }

  type AuditLogConnection {
    edges: [AuditLogEdge!]!
    pageInfo: PageInfo!
  }

  type AuditLogEdge {
    node: AuditLogEntry!
    cursor: String!
  }

  enum MatchmakingKind {
    SOLO
    TEAM
  }

  """
  How much time someone can give (§22.1). Optional everywhere: a post is useful without it,
  and requiring it would make the lightest action on the board heavier.
  """
  enum MatchmakingAvailability {
    FULL_TIME
    PART_TIME
    WEEKENDS
    EVENINGS
  }

  enum RemotePreference {
    REMOTE
    ONSITE
    HYBRID
    NO_PREFERENCE
  }

  type MatchmakingPost {
    id: ID!
    orgId: ID!
    challengeId: ID!
    authorId: ID!
    teamId: ID
    kind: MatchmakingKind!
    title: String!
    body: String!
    skills: [String!]!
    openRoles: [String!]!
    active: Boolean!
    createdAt: DateTime!
    "IANA identifier, so posts are comparable. A free-text label could not be filtered on."
    timezone: String
    availability: MatchmakingAvailability
    languages: [String!]!
    remotePreference: RemotePreference
    trackId: ID
  }

  type MatchmakingPostConnection {
    edges: [MatchmakingPostEdge!]!
    pageInfo: PageInfo!
  }

  type MatchmakingPostEdge {
    node: MatchmakingPost!
    cursor: String!
  }

  type SubmissionAsset {
    id: ID!
    submissionId: ID!
    status: String!
    sortOrder: Int!
    secureUrl: String
    publicId: String
    width: Int
    height: Int
    errorMessage: String
  }

  """
  Queue ordering for support work (§28.3). Mirrors the CHECK constraint on the column.
  """
  enum SupportTicketPriority {
    LOW
    NORMAL
    HIGH
    URGENT
  }

  """
  The staff-facing projection. \`internalNotes\` appears here and **never** on
  \`SupportTicket\`, which is what the requester reads.
  """
  type SupportTicketAdmin {
    id: ID!
    userId: ID!
    type: String!
    title: String!
    description: String!
    status: String!
    priority: SupportTicketPriority!
    "Null when unassigned — the queue's definition of untriaged."
    assignedToUserId: ID
    assignedAt: DateTime
    internalNotes: String
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type SupportTicketAdminConnection {
    edges: [SupportTicketAdminEdge!]!
    pageInfo: PageInfo!
  }

  type SupportTicketAdminEdge {
    node: SupportTicketAdmin!
    cursor: String!
  }

  input RubricCriterionInput {
    name: String!
    description: String
    minimumScore: Float
    maxScore: Float!
    precision: Int
    required: Boolean
    weight: Float
    sortOrder: Int
  }

  extend type Query {
    """Org-scoped challenge lookup by slug (member or public when visibility allows)."""
    challengeBySlug(orgId: ID!, slug: String!): Challenge
    """Public browse: resolve org by slug then challenge by slug."""
    publicChallengeBySlug(orgSlug: String!, challengeSlug: String!): Challenge
    rubric(orgId: ID!, challengeId: ID!): Rubric
    judgeAssignments(orgId: ID!, challengeId: ID!): [JudgeAssignment!]!
    myJudgeAssignments(orgId: ID!, challengeId: ID!): [JudgeAssignment!]!
    auditLog(orgId: ID!, after: String, first: Int = 50): AuditLogConnection!
    platformAuditLog(after: String, first: Int = 50): AuditLogConnection!
    """
    Filters are applied in the database, not the client (§22.1).

    Filtering browser-side would mean shipping every post in the challenge to every browser
    and paginating a filtered subset of an unfiltered page — which produces short pages and
    missing results rather than a correct filtered list.

    \`skillsAny\` and \`languagesAny\` match if the post lists **any** of the given values;
    someone looking for a React developer is not looking for one who knows only React.
    """
    matchmakingPosts(
      orgId: ID!
      challengeId: ID!
      after: String
      first: Int = 20
      activeOnly: Boolean = true
      kind: MatchmakingKind
      skillsAny: [String!]
      languagesAny: [String!]
      timezone: String
      availability: MatchmakingAvailability
      remotePreference: RemotePreference
      trackId: ID
    ): MatchmakingPostConnection!
    submissionAssets(orgId: ID!, submissionId: ID!): [SubmissionAsset!]!
    allSupportTickets(after: String, first: Int = 50): SupportTicketAdminConnection!
  }

  extend type Mutation {
    """
    Platform staff action: signs out every session for a user (§9.1). Requires a reason and
    writes an append-only audit entry plus a security event against the target account.
    """
    adminRevokeUserSessions(userId: ID!, reason: String!): Boolean!
    """
    Platform superadmin action: irreversibly scrubs a user's identifying data (§20.3).
    Referencing audit entries, submission revisions, scorecards and published result
    snapshots are preserved. Refused while the user solely owns a live organization.
    """
    pseudonymizeUser(userId: ID!, reason: String!): Boolean!
    """
    Platform staff action: permanently retires an organization workspace (§20.3). Terminal —
    memberships and unredeemed invitations are revoked and the org leaves the public catalog.
    """
    closeOrganization(orgId: ID!, reason: String!): Organization!
    defineRubric(
      orgId: ID!
      challengeId: ID!
      roundId: ID
      name: String!
      criteria: [RubricCriterionInput!]!
    ): Rubric!
    activateRubric(
      orgId: ID!
      rubricId: ID!
      reason: String
    ): Rubric!
    reopenScorecard(
      orgId: ID!
      scorecardId: ID!
      expectedVersion: Int!
      reason: String!
    ): Boolean!
    assignJudge(
      orgId: ID!
      challengeId: ID!
      judgeUserId: ID!
      submissionId: ID
    ): JudgeAssignment!
    """
    Legacy alias: publishes an immutable ResultSnapshot.
    Prefer publishResultSnapshot for full payload.
    """
    publishResults(orgId: ID!, challengeId: ID!, reason: String): PublishResultsPayload!
    postMatchmakingListing(
      orgId: ID!
      challengeId: ID!
      kind: MatchmakingKind!
      title: String!
      body: String!
      skills: [String!]
      openRoles: [String!]
      teamId: ID
      timezone: String
      availability: MatchmakingAvailability
      languages: [String!]
      remotePreference: RemotePreference
      trackId: ID
    ): MatchmakingPost!
    withdrawMatchmakingListing(orgId: ID!, postId: ID!): Boolean!
    removeSubmissionImage(orgId: ID!, assetId: ID!): Boolean!
    """
    Every field is optional so triage can change one thing at a time (§28.3).

    Passing \`assignedToUserId: null\` explicitly unassigns; omitting it leaves the assignee
    alone. \`internalNotes\` is staff-only and is never echoed to the requester's view.
    """
    updateSupportTicketStatus(
      ticketId: ID!
      status: String
      internalNotes: String
      priority: SupportTicketPriority
      assignedToUserId: ID
    ): SupportTicketAdmin!
  }
`;
