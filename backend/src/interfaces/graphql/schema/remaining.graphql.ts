export const remainingTypeDefs = /* GraphQL */ `
  enum TeamStatus {
    FORMING
    ACTIVE
    LOCKED
    WITHDRAWN
    DISQUALIFIED
  }

  type Team {
    id: ID!
    orgId: ID!
    challengeId: ID!
    name: String!
    slug: String
    description: String
    publicVisible: Boolean!
    maxMembers: Int!
    leadParticipantId: ID!
    status: TeamStatus!
    rosterLocked: Boolean!
    version: Int!
    roundId: ID
    trackId: ID
    createdAt: DateTime!
  }

  type TeamRosterMember {
    id: ID!
    participantId: ID!
    userId: ID!
    role: String!
    status: String!
    version: Int!
    joinedAt: DateTime
  }

  type CreateTeamPayload {
    team: Team!
  }

  type TeamInvitation {
    id: ID!
    orgId: ID!
    teamId: ID!
    invitedUserId: ID
    invitedEmail: String
    status: String!
    expiresAt: DateTime!
    acceptedAt: DateTime
    revokedAt: DateTime
    createdAt: DateTime!
  }

  type CreateTeamInvitationPayload {
    invitation: TeamInvitation!
    inviteToken: String!
  }

  type TeamJoinRequest {
    id: ID!
    orgId: ID!
    teamId: ID!
    participantId: ID!
    status: String!
    message: String
    decidedAt: DateTime
    decidedByUserId: ID
    createdAt: DateTime!
  }

  type TeamJoinRequestPayload {
    request: TeamJoinRequest!
    alreadyPending: Boolean!
  }

  type Submission {
    id: ID!
    orgId: ID!
    challengeId: ID!
    teamId: ID!
    trackId: ID
    track: ChallengeTrack
    title: String!
    summary: String
    techStack: [String!]!
    repoUrl: String
    deckUrl: String
    demoVideoUrl: String
    status: String!
    version: Int!
    currentRevisionNumber: Int!
    locked: Boolean!
    submittedAt: DateTime
    createdAt: DateTime!
  }

  type LeaderboardRow {
    submissionId: ID!
    totalScore: Float!
    rank: Int!
  }

  type CriterionScore {
    id: ID!
    criterionId: ID!
    score: Float!
    comment: String
    version: Int!
    updatedAt: DateTime!
  }

  type Scorecard {
    id: ID!
    orgId: ID!
    assignmentId: ID!
    submissionId: ID!
    rubricId: ID!
    judgeUserId: ID!
    status: String!
    overallComment: String
    submittedAt: DateTime
    reopenedAt: DateTime
    version: Int!
    updatedAt: DateTime!
    criterionScores: [CriterionScore!]!
  }

  type MyWorkRegistration {
    id: ID!
    orgId: ID!
    challengeId: ID!
    challengeTitle: String!
    status: String!
    updatedAt: DateTime!
  }

  type MyWorkTeam {
    id: ID!
    orgId: ID!
    challengeId: ID!
    challengeTitle: String!
    name: String!
    role: String!
    status: String!
  }

  type MyWorkSubmission {
    id: ID!
    orgId: ID!
    challengeId: ID!
    teamId: ID!
    title: String!
    status: String!
    revisionNumber: Int!
    submittedAt: DateTime
  }

  type MyWorkInvitation {
    id: ID!
    orgId: ID!
    teamId: ID!
    teamName: String!
    status: String!
    expiresAt: DateTime!
  }

  type MyWorkJudgingAssignment {
    id: ID!
    orgId: ID!
    challengeId: ID!
    challengeTitle: String!
    submissionId: ID
    status: String!
    conflictStatus: String!
  }

  type MyWorkDeadline {
    challengeId: ID!
    orgId: ID!
    challengeTitle: String!
    registrationClosesAt: DateTime
    submissionDeadline: DateTime
    endsAt: DateTime
    scheduleVersion: Int!
  }

  type MyWorkAnnouncement {
    id: ID!
    orgId: ID!
    challengeId: ID
    title: String!
    createdAt: DateTime!
  }

  type MyWork {
    registrations: [MyWorkRegistration!]!
    teams: [MyWorkTeam!]!
    submissions: [MyWorkSubmission!]!
    invitations: [MyWorkInvitation!]!
    judgingAssignments: [MyWorkJudgingAssignment!]!
    deadlines: [MyWorkDeadline!]!
    announcements: [MyWorkAnnouncement!]!
  }

  type Announcement {
    id: ID!
    orgId: ID!
    challengeId: ID
    authorId: ID!
    author: PublicUser
    title: String!
    body: String!
    createdAt: DateTime!
  }

  type SupportTicket {
    id: ID!
    type: String!
    title: String!
    description: String!
    status: String!
    createdAt: DateTime!
  }

  type OrgDashboard {
    memberCount: Int!
    challengeCount: Int!
    submissionCount: Int!
    teamCount: Int!
    engagementScore: Float!
    computedAt: DateTime
    source: String!
  }

  type TeamConnection {
    edges: [TeamEdge!]!
    pageInfo: PageInfo!
  }

  type TeamEdge {
    node: Team!
    cursor: String!
  }

  type SubmissionConnection {
    edges: [SubmissionEdge!]!
    pageInfo: PageInfo!
  }

  type SubmissionEdge {
    node: Submission!
    cursor: String!
  }

  type AnnouncementConnection {
    edges: [AnnouncementEdge!]!
    pageInfo: PageInfo!
  }

  type AnnouncementEdge {
    node: Announcement!
    cursor: String!
  }

  type SupportTicketConnection {
    edges: [SupportTicketEdge!]!
    pageInfo: PageInfo!
  }

  type SupportTicketEdge {
    node: SupportTicket!
    cursor: String!
  }

  extend type Query {
    teamsForChallenge(orgId: ID!, challengeId: ID!, after: String, first: Int = 20): TeamConnection!
    submissionsForChallenge(orgId: ID!, challengeId: ID!, after: String, first: Int = 20): SubmissionConnection!
    """Organizer-only mutable scoring projection. Never an official result."""
    leaderboard(orgId: ID!, challengeId: ID!): [LeaderboardRow!]!
    announcements(orgId: ID!, challengeId: ID, after: String, first: Int = 20): AnnouncementConnection!
    mySupportTickets(after: String, first: Int = 20): SupportTicketConnection!
    orgDashboard(orgId: ID!): OrgDashboard!
    teamInvitations(orgId: ID!, teamId: ID!): [TeamInvitation!]!
    teamJoinRequests(orgId: ID!, teamId: ID!): [TeamJoinRequest!]!
    teamRoster(orgId: ID!, teamId: ID!): [TeamRosterMember!]!
    teamSubmission(orgId: ID!, teamId: ID!): Submission
    scorecard(orgId: ID!, scorecardId: ID!): Scorecard
    myScorecards(orgId: ID!, challengeId: ID!): [Scorecard!]!
    challengeScorecards(
      orgId: ID!
      challengeId: ID!
      submissionId: ID
    ): [Scorecard!]!
    myWork: MyWork!
  }

  extend type Mutation {
    createTeam(orgId: ID!, challengeId: ID!, name: String!): CreateTeamPayload!
    leaveTeam(orgId: ID!, teamId: ID!): Boolean!
    transferTeamLead(orgId: ID!, teamId: ID!, targetUserId: ID!): Boolean!
    setTeamRosterLock(
      orgId: ID!
      teamId: ID!
      locked: Boolean!
      expectedVersion: Int!
      reason: String!
    ): Team!
    createTeamInvitation(
      orgId: ID!
      teamId: ID!
      invitedUserId: ID
      invitedEmail: String
      expiresInHours: Int = 168
    ): CreateTeamInvitationPayload!
    respondToTeamInvitation(
      orgId: ID
      invitationId: ID!
      inviteToken: String!
      response: String!
    ): Team!
    revokeTeamInvitation(orgId: ID!, invitationId: ID!): Boolean!
    requestToJoinTeam(
      orgId: ID!
      teamId: ID!
      message: String
    ): TeamJoinRequestPayload!
    decideTeamJoinRequest(
      orgId: ID!
      requestId: ID!
      decision: String!
    ): TeamJoinRequest!
    withdrawTeamJoinRequest(orgId: ID!, requestId: ID!): Boolean!
    createSubmission(
      orgId: ID!
      teamId: ID!
      title: String!
      summary: String
      techStack: [String!]
      repoUrl: String
      deckUrl: String
      demoVideoUrl: String
      trackId: ID
    ): Submission!
    submitScore(
      orgId: ID!
      submissionId: ID!
      criterionId: ID!
      value: Float!
      comment: String
    ): Boolean!
    submitScorecard(orgId: ID!, submissionId: ID!, overallComment: String): Boolean!
    declareJudgeConflict(
      orgId: ID!
      challengeId: ID!
      submissionId: ID
      reason: String!
    ): Boolean!
    confirmJudgeNoConflict(
      orgId: ID!
      challengeId: ID!
      submissionId: ID
    ): Boolean!
    createAnnouncement(orgId: ID!, challengeId: ID, title: String!, body: String!): Announcement!
    submitSupportTicket(type: String!, title: String!, description: String!): SupportTicket!
  }
`;
