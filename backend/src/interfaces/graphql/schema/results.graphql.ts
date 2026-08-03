/** Gate 5: immutable result snapshots + GraphQL SSE realtime hints */
export const resultsTypeDefs = /* GraphQL */ `
  type ResultSnapshotEntry {
    id: ID!
    submissionId: ID!
    rank: Int!
    aggregateScore: Float!
    judgeCount: Int!
    disqualified: Boolean!
  }

  type ResultSnapshot {
    id: ID!
    orgId: ID!
    challengeId: ID!
    versionNumber: Int!
    status: String!
    generatedAt: DateTime!
    publishedAt: DateTime
    publishedByUserId: ID
    reason: String
    entries: [ResultSnapshotEntry!]!
  }

  type PublishResultsPayload {
    published: Boolean!
    snapshotId: ID!
    versionNumber: Int!
  }

  type ResultPreparationIssue {
    code: String!
    message: String!
    assignmentId: ID
    submissionId: ID
  }

  type PreparedResultEntry {
    submissionId: ID!
    rank: Int!
    aggregateScore: Float!
    judgeCount: Int!
    disqualified: Boolean!
    """Within the policy's finalist cut. Always false for a disqualified entry."""
    finalist: Boolean!
    tieBreakData: JSON!
  }

  enum JudgingMethod {
    """Rubric criterion weights applied per card, then the mean across judges."""
    WEIGHTED_MEAN
    """Every criterion weighted equally, then the mean across judges."""
    MEAN
    """Criterion weights applied, then the median across judges."""
    MEDIAN
    """Criterion weights applied, then a mean across judges after trimming both ends."""
    TRIMMED_MEAN
  }

  enum MissingScoreTreatment {
    """A missing required criterion blocks publication."""
    INCOMPLETE
    """A missing score counts as the criterion minimum and keeps its weight."""
    TREAT_AS_MINIMUM
    """The criterion leaves the calculation; the rest are re-normalised."""
    IGNORE
  }

  enum JudgeNormalization {
    NONE
    """Rescale each judge's scores to correct for harshness. Never applied implicitly."""
    Z_SCORE
  }

  enum DisqualificationHandling {
    """Omit disqualified submissions from the ranking entirely."""
    EXCLUDE
    """Keep them visible, ranked below every eligible submission."""
    RANK_LAST
  }

  enum TieBreakRule {
    AGGREGATE_SCORE_DESC
    JUDGE_COUNT_DESC
    HIGHEST_SINGLE_SCORE_DESC
    LOWEST_SINGLE_SCORE_DESC
    MEDIAN_SCORE_DESC
    SUBMISSION_ID_ASC
  }

  """
  Versioned judging aggregation policy (§16.4). Immutable once ACTIVE — changing the rules
  after activation requires defining and activating a new version.
  """
  type JudgingPolicy {
    id: ID!
    orgId: ID!
    challengeId: ID!
    roundId: ID!
    versionNumber: Int!
    status: String!
    method: JudgingMethod!
    trimFraction: Float!
    minimumCompletedJudges: Int!
    missingScoreTreatment: MissingScoreTreatment!
    judgeNormalization: JudgeNormalization!
    tieBreakSequence: [TieBreakRule!]!
    decimalPlaces: Int!
    disqualificationHandling: DisqualificationHandling!
    """Null means every ranked submission is a finalist."""
    finalistCount: Int
    """
    When true, judge-facing reads redact team and participant identity (§25.2).

    Part of the policy rather than a challenge setting because it is a scoring rule: it must be
    fixed before judging begins and provable afterwards, and it inherits the policy's
    immutable-once-active governance. Enforcement is server-side in the read path — a
    client-side blind is not a blind.
    """
    blindJudging: Boolean!
    activatedAt: DateTime
    createdAt: DateTime!
  }

  type ResultPreparation {
    ready: Boolean!
    issues: [ResultPreparationIssue!]!
    policy: JSON!
    rubricSnapshot: JSON!
    rubricId: ID!
    roundId: ID!
    entries: [PreparedResultEntry!]!
  }

  """
  Non-authoritative realtime hint. Clients must re-query GraphQL after receiving.
  """
  type RealtimeHint {
    type: String!
    sequence: String!
    orgId: ID
    challengeId: ID
    entityType: String
    entityId: ID
    payload: JSON
    occurredAt: DateTime!
  }

  extend type Query {
    """Official published results for a challenge (immutable snapshot)."""
    publishedResultSnapshot(orgId: ID!, challengeId: ID!): ResultSnapshot
    resultSnapshot(orgId: ID!, snapshotId: ID!): ResultSnapshot
    resultSnapshotVersions(orgId: ID!, challengeId: ID!): [ResultSnapshot!]!
    prepareResults(orgId: ID!, challengeId: ID!): ResultPreparation!
    """
    Active and draft judging policies for a round. Omit roundId for the first round.
    Returns null when neither exists; result preparation then uses the documented default.
    """
    judgingPolicy(orgId: ID!, challengeId: ID!, roundId: ID): JudgingPolicyPair!
  }

  type JudgingPolicyPair {
    active: JudgingPolicy
    draft: JudgingPolicy
    """The rules preparation would apply right now, configured or default."""
    effective: JudgingPolicy
  }

  extend type Mutation {
    """
    Publish official results as a new immutable ResultSnapshot (admin).
    """
    publishResultSnapshot(
      orgId: ID!
      challengeId: ID!
      reason: String
    ): PublishResultsPayload!

    """
    Creates or replaces the DRAFT judging policy for a round. Unspecified fields fall back
    to the documented default rather than to the previous draft's value.
    """
    defineJudgingPolicy(
      orgId: ID!
      challengeId: ID!
      roundId: ID
      method: JudgingMethod
      trimFraction: Float
      minimumCompletedJudges: Int
      missingScoreTreatment: MissingScoreTreatment
      judgeNormalization: JudgeNormalization
      tieBreakSequence: [TieBreakRule!]
      decimalPlaces: Int
      disqualificationHandling: DisqualificationHandling
      finalistCount: Int
      blindJudging: Boolean
    ): JudgingPolicy!

    """
    Promotes the draft to ACTIVE and retires the previous version. Refused once any
    scorecard for the round has been finalized.
    """
    activateJudgingPolicy(
      orgId: ID!
      policyId: ID!
      reason: String
    ): JudgingPolicy!
  }

  extend type Subscription {
    """
    SSE-backed challenge hints (results, announcements scoped to challenge).
    Authorization is checked at connection and again for every delivered event.
    """
    challengeRealtime(challengeId: ID!): RealtimeHint!
  }
`;
