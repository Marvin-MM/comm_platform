/** Gate 3: challenge registration / participation separate from org membership */
export const participationTypeDefs = /* GraphQL */ `
  enum RegistrationStatus {
    DRAFT
    SUBMITTED
    UNDER_REVIEW
    APPROVED
    WAITLISTED
    REJECTED
    WITHDRAWN
  }

  enum ParticipantStatus {
    ACTIVE
    SUSPENDED
    WITHDRAWN
    DISQUALIFIED
  }

  type ChallengeRegistration {
    id: ID!
    orgId: ID!
    challengeId: ID!
    userId: ID!
    status: RegistrationStatus!
    registrationAnswers: JSON!
    termsVersion: String
    termsId: ID
    formVersionId: ID
    submittedAt: DateTime
    decidedAt: DateTime
    createdAt: DateTime!
  }

  type ChallengeParticipant {
    id: ID!
    orgId: ID!
    challengeId: ID!
    userId: ID!
    registrationId: ID!
    status: ParticipantStatus!
    joinedAt: DateTime!
  }

  type ChallengeRound {
    id: ID!
    orgId: ID!
    challengeId: ID!
    sequence: Int!
    name: String!
    submissionOpensAt: DateTime
    submissionClosesAt: DateTime
    judgingOpensAt: DateTime
    judgingClosesAt: DateTime
    plannedResultsAt: DateTime
    version: Int!
  }

  enum RegistrationFieldType {
    TEXT
    TEXTAREA
    SELECT
    MULTI_SELECT
    BOOLEAN
  }

  input RegistrationFieldInput {
    key: String!
    label: String!
    type: RegistrationFieldType!
    required: Boolean!
    options: [String!]
    maximumLength: Int
  }

  type RegistrationField {
    key: String!
    label: String!
    type: RegistrationFieldType!
    required: Boolean!
    options: [String!]!
    maximumLength: Int
  }

  type RegistrationFormVersion {
    id: ID!
    versionNumber: Int!
    status: String!
    fields: [RegistrationField!]!
    eligibilityNotice: String
    activatedAt: DateTime!
  }

  type ChallengeTermsVersion {
    id: ID!
    versionNumber: Int!
    status: String!
    title: String!
    content: String!
    activatedAt: DateTime!
  }

  type ChallengeRegistrationConfiguration {
    challengeId: ID!
    form: RegistrationFormVersion!
    terms: ChallengeTermsVersion!
  }

  type PublishReadinessResult {
    ready: Boolean!
    issues: [PublishReadinessIssue!]!
  }

  input ChallengeRoundScheduleInput {
    sequence: Int!
    name: String!
    submissionOpensAt: DateTime
    submissionClosesAt: DateTime
    judgingOpensAt: DateTime
    judgingClosesAt: DateTime
    plannedResultsAt: DateTime
  }

  type RegisterForChallengePayload {
    registrationId: ID!
    status: RegistrationStatus!
    participantId: ID
  }

  type PublishReadinessIssue {
    code: String!
    message: String!
    field: String
  }

  extend type Query {
    myChallengeRegistrations: [ChallengeRegistration!]!
    challengeRegistrations(orgId: ID!, challengeId: ID!, status: RegistrationStatus): [ChallengeRegistration!]!
    challengeParticipants(orgId: ID!, challengeId: ID!): [ChallengeParticipant!]!
    challengeRounds(orgId: ID!, challengeId: ID!): [ChallengeRound!]!
    challengeOperationalPhase(orgId: ID!, challengeId: ID!): String!
    challengeRegistrationConfiguration(challengeId: ID!): ChallengeRegistrationConfiguration!
    challengePublishReadiness(orgId: ID!, challengeId: ID!): PublishReadinessResult!
  }

  extend type Mutation {
    """Register for a challenge as an authenticated user (no org membership required for public challenges)."""
    registerForChallenge(
      challengeId: ID!
      termsId: ID!
      formVersionId: ID!
      answers: JSON
    ): RegisterForChallengePayload!

    configureChallengeRegistration(
      orgId: ID!
      challengeId: ID!
      fields: [RegistrationFieldInput!]!
      eligibilityNotice: String
      termsTitle: String!
      termsContent: String!
    ): ChallengeRegistrationConfiguration!

    createChallengeRound(
      orgId: ID!
      challengeId: ID!
      expectedChallengeVersion: Int!
      reason: String!
      round: ChallengeRoundScheduleInput!
    ): ChallengeRound!

    updateChallengeRound(
      orgId: ID!
      challengeId: ID!
      roundId: ID!
      expectedChallengeVersion: Int!
      expectedRoundVersion: Int!
      reason: String!
      round: ChallengeRoundScheduleInput!
    ): ChallengeRound!

    deleteChallengeRound(
      orgId: ID!
      challengeId: ID!
      roundId: ID!
      expectedChallengeVersion: Int!
      expectedRoundVersion: Int!
      reason: String!
    ): Boolean!

    withdrawChallengeRegistration(challengeId: ID!): Boolean!

    decideChallengeRegistration(
      orgId: ID!
      registrationId: ID!
      decision: RegistrationStatus!
      reason: String
    ): RegisterForChallengePayload!
  }
`;
