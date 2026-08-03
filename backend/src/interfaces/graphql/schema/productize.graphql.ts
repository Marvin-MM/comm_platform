/** Remaining product surface: tracks, submission update, announcements, export, team admin */
export const productizeTypeDefs = /* GraphQL */ `
  type ChallengeTrack {
    id: ID!
    orgId: ID!
    challengeId: ID!
    name: String!
    description: String
    createdAt: DateTime!
  }

  type ExportJob {
    exportId: ID!
    status: String!
    orgId: ID
    challengeId: ID
    errorMessage: String
    updatedAt: DateTime
  }

  extend type Query {
    challengeTracks(orgId: ID!, challengeId: ID!): [ChallengeTrack!]!
    exportJobStatus(exportId: ID!): ExportJob
  }

  extend type Mutation {
    createChallengeTrack(
      orgId: ID!
      challengeId: ID!
      name: String!
      description: String
    ): ChallengeTrack!
    updateChallengeTrack(
      orgId: ID!
      trackId: ID!
      name: String
      description: String
    ): ChallengeTrack!
    deleteChallengeTrack(orgId: ID!, trackId: ID!): Boolean!

    updateSubmission(
      orgId: ID!
      submissionId: ID!
      title: String
      summary: String
      techStack: [String!]
      repoUrl: String
      deckUrl: String
      demoVideoUrl: String
      trackId: ID
      adminOverride: Boolean
    ): Submission!

    updateAnnouncement(
      orgId: ID!
      announcementId: ID!
      title: String
      body: String
    ): Announcement!
    deleteAnnouncement(orgId: ID!, announcementId: ID!): Boolean!

    removeTeamMember(orgId: ID!, teamId: ID!, userId: ID!): Boolean!

    exportPostEventData(orgId: ID!, challengeId: ID): ExportJob!
  }
`;
