/** Gate 4: signed media upload intents (no binary through API on happy path) */
export const mediaTypeDefs = /* GraphQL */ `
  type SignedUploadParams {
    cloudName: String!
    apiKey: String!
    timestamp: Int!
    publicId: String!
    folder: String!
    signature: String!
    eager: String
    resourceType: String!
    allowedFormats: String!
    maxFileSize: Int!
  }

  type MediaUploadIntentPayload {
    intentId: ID!
    upload: SignedUploadParams!
    expiresAt: DateTime!
  }

  type CompleteMediaUploadPayload {
    assetId: ID!
    secureUrl: String!
  }

  type FinalizeSubmissionPayload {
    revisionId: ID!
    submissionId: ID!
    revisionNumber: Int!
    status: String!
    submittedAt: DateTime!
    submittedByUserId: ID!
    submissionType: String!
    snapshot: JSON!
    rosterSnapshot: JSON!
    reason: String
  }

  type ReopenSubmissionPayload {
    status: String!
  }

  extend type Query {
    submissionReceipt(
      orgId: ID!
      submissionId: ID!
      revisionNumber: Int
    ): FinalizeSubmissionPayload
  }

  extend type Mutation {
    """
    Create a short-lived Cloudinary signed upload intent for a submission image.
    Client uploads directly to Cloudinary, then calls completeMediaUpload.
    """
    createMediaUploadIntent(orgId: ID!, submissionId: ID!): MediaUploadIntentPayload!

    """
    Verify Cloudinary resource and attach READY asset. Server re-fetches metadata.
    """
    completeMediaUpload(
      intentId: ID!
      publicId: String!
      version: Int!
      signature: String!
    ): CompleteMediaUploadPayload!

    """
    Finalize a draft/reopened submission: creates immutable revision + roster snapshot.
    """
    finalizeSubmission(orgId: ID!, submissionId: ID!, reason: String): FinalizeSubmissionPayload!

    """
    Admin reopen of a finalized submission (audited).
    """
    reopenSubmission(orgId: ID!, submissionId: ID!, reason: String!): ReopenSubmissionPayload!
  }
`;
