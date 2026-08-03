export const challengeTypeDefs = /* GraphQL */ `
  enum ChallengeAdministrativeStatus {
    DRAFT
    PUBLISHED
    CANCELLED
    ARCHIVED
  }

  enum ChallengeOperationalPhase {
    DRAFT
    UPCOMING
    REGISTRATION_OPEN
    REGISTRATION_CLOSED
    TEAM_FORMATION
    SUBMISSIONS_OPEN
    SUBMISSIONS_CLOSED
    JUDGING
    AWAITING_RESULTS
    RESULTS_PUBLISHED
    CANCELLED
    ARCHIVED
  }

  enum ChallengeVisibility {
    PUBLIC
    PRIVATE
  }

  enum ChallengeRegistrationMode {
    OPEN
    INVITE_ONLY
    CLOSED
  }

  type Challenge {
    id: ID!
    orgId: ID!
    title: String!
    slug: String!
    description: String
    administrativeStatus: ChallengeAdministrativeStatus!
    operationalPhase: ChallengeOperationalPhase!
    visibility: ChallengeVisibility!
    timezone: String!
    registrationMode: ChallengeRegistrationMode!
    registrationApprovalRequired: Boolean!
    registrationOpensAt: DateTime
    registrationClosesAt: DateTime
    teamFormationOpensAt: DateTime
    teamFormationClosesAt: DateTime
    startsAt: DateTime
    endsAt: DateTime
    submissionDeadline: DateTime
    tags: [String!]!
    allowMultipleTeams: Boolean!
    resultsPublic: Boolean!
    submissionsPublic: Boolean!
    maxTeamSize: Int!
    scheduleVersion: Int!
    version: Int!
    createdAt: DateTime!
  }

  type ChallengeConnection {
    edges: [ChallengeEdge!]!
    pageInfo: PageInfo!
  }

  type ChallengeEdge {
    node: Challenge!
    cursor: String!
  }

  extend type Query {
    publicChallenges(
      orgId: ID
      search: String
      tag: String
      tagsAny: [String!]
      administrativeStatus: ChallengeAdministrativeStatus
      startsAfter: DateTime
      startsBefore: DateTime
      endsAfter: DateTime
      endsBefore: DateTime
      registrationOpenOnly: Boolean = false
      submissionsOpenOnly: Boolean = false
      after: String
      first: Int = 20
    ): ChallengeConnection!
    challenge(id: ID!): Challenge
    orgChallenges(orgId: ID!, after: String, first: Int = 20): ChallengeConnection!
    """
    What a deadline change would affect, before committing to it (§21.3).

    A deadline change is consequential and irreversible in effect — participants plan around
    it and are notified — so the confirmation has to state its consequences rather than ask
    "are you sure". Computing the affected counts on the server means the dialog cannot
    understate them, and returning \`scheduleVersion\` lets the caller pass the same value it
    previewed as \`expectedVersion\`, so a concurrent edit between preview and commit is caught
    rather than silently overwritten.
    """
    challengeDeadlineChangePreview(
      orgId: ID!
      challengeId: ID!
      newDeadline: DateTime!
    ): DeadlineChangePreview!
  }

  type DeadlineChangePreview {
    currentDeadline: DateTime
    proposedDeadline: DateTime!
    "IANA identifier the challenge is scheduled in — the deadline is meaningless without it."
    timezone: String!
    "Negative when the deadline moves earlier. Rendering a direction is the caller's job."
    deltaMinutes: Int!
    "The phase the challenge is in right now, which decides who is mid-flight."
    currentPhase: ChallengeOperationalPhase!
    "Approved participants who will be notified."
    affectedParticipantCount: Int!
    "Teams holding a draft submission — the people for whom the change is material."
    affectedDraftSubmissionCount: Int!
    "Submissions already finalized, which a later deadline reopens the field around."
    finalizedSubmissionCount: Int!
    "Pass back as \`expectedVersion\` so a concurrent edit is refused, not overwritten."
    scheduleVersion: Int!
    """
    Reasons the change would be rejected or is inadvisable, as stable codes. Empty means the
    change is safe to apply.
    """
    warnings: [String!]!
  }

  extend type Mutation {
    createChallenge(orgId: ID!, title: String!, slug: String, description: String): Challenge!
    updateChallenge(
      orgId: ID!
      challengeId: ID!
      title: String
      description: String
      visibility: ChallengeVisibility
      timezone: String
      registrationMode: ChallengeRegistrationMode
      registrationApprovalRequired: Boolean
      registrationOpensAt: DateTime
      registrationClosesAt: DateTime
      teamFormationOpensAt: DateTime
      teamFormationClosesAt: DateTime
      startsAt: DateTime
      endsAt: DateTime
      submissionDeadline: DateTime
      tags: [String!]
      allowMultipleTeams: Boolean
      resultsPublic: Boolean
      submissionsPublic: Boolean
      maxTeamSize: Int
    ): Challenge!
    publishChallenge(orgId: ID!, challengeId: ID!): Challenge!
    pushChallengeDeadline(
      orgId: ID!
      challengeId: ID!
      newDeadline: DateTime!
      expectedVersion: Int!
      reason: String!
    ): Challenge!
    archiveChallenge(orgId: ID!, challengeId: ID!): Challenge!
  }
`;
