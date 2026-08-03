export const engagementTypeDefs = /* GraphQL */ `
  # ─── Notifications (§16 header indicator, §19 needs-attention) ──────────────

  """
  Mirrors the domain union in \`domain/notification/entities/Notification.ts\`. Closed on
  purpose: the client groups, icons and prioritises by category, so an unrecognised value has
  no sensible rendering.
  """
  enum NotificationCategory {
    ANNOUNCEMENT
    REGISTRATION_DECIDED
    TEAM_INVITATION
    TEAM_JOIN_REQUEST
    JUDGE_ASSIGNED
    SCORECARD_DUE
    RESULTS_PUBLISHED
    SUBMISSION_REOPENED
    DEADLINE_APPROACHING
    ACCOUNT_SECURITY
    ORGANIZATION_LIFECYCLE
  }

  type Notification {
    id: ID!
    """
    Null for platform-level notices that belong to no organization.
    """
    orgId: ID
    challengeId: ID
    category: NotificationCategory!
    title: String!
    body: String
    """
    Always a relative path. The database refuses anything absolute or protocol-relative, so
    this can be navigated to without an allowlist on the client.
    """
    linkPath: String
    readAt: DateTime
    createdAt: DateTime!
  }

  type NotificationEdge {
    cursor: String!
    node: Notification!
  }

  type NotificationConnection {
    edges: [NotificationEdge!]!
    pageInfo: PageInfo!
    """
    Unread across the whole account, not just this page — it drives the header badge, which is
    not scoped to whatever the user happens to be looking at.
    """
    unreadCount: Int!
  }

  type MarkNotificationReadPayload {
    """
    The authoritative count after the change, so the client does not decrement locally and
    drift between tabs.
    """
    unreadCount: Int!
  }

  # ─── Saved challenges (§15.2 Discover) ─────────────────────────────────────

  type SavedChallenge {
    id: ID!
    challengeId: ID!
    challenge: Challenge
    createdAt: DateTime!
  }

  # ─── Public challenge content (§17.4) ──────────────────────────────────────

  type ChallengePrize {
    id: ID!
    orgId: ID!
    challengeId: ID!
    """
    Null when the prize is challenge-wide rather than awarded per track.
    """
    trackId: ID
    """
    1 = first place. Not unique: joint placings and per-track prizes both repeat a rank.
    """
    rank: Int!
    title: String!
    description: String
    """
    Free text ("$5,000", "Mentorship"). Not every prize is money, and nothing sorts by value.
    """
    valueLabel: String
    position: Int!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type ChallengeFaq {
    id: ID!
    orgId: ID!
    challengeId: ID!
    question: String!
    answer: String!
    position: Int!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  extend type Query {
    "The caller's notification feed, newest first."
    myNotifications(
      after: String
      first: Int = 20
      unreadOnly: Boolean = false
      category: NotificationCategory
    ): NotificationConnection!

    "Just the badge. Cheaper than fetching a page to count it."
    unreadNotificationCount: Int!

    "Challenges the caller explicitly saved."
    savedChallenges(after: String, first: Int = 20): [SavedChallenge!]!

    """
    Public challenge content. Visibility follows the challenge itself through RLS, so an
    anonymous caller sees exactly the prizes of challenges they could already read.
    """
    challengePrizes(challengeId: ID!): [ChallengePrize!]!
    challengeFaqs(challengeId: ID!): [ChallengeFaq!]!
  }

  extend type Mutation {
    markNotificationRead(notificationId: ID!): MarkNotificationReadPayload!
    "Returns how many were still unread, so the UI can confirm a real change."
    markAllNotificationsRead: Int!

    saveChallenge(challengeId: ID!): Boolean!
    unsaveChallenge(challengeId: ID!): Boolean!

    """
    Creates when \`prizeId\` is omitted, updates when supplied.

    One mutation rather than a create/update pair because the editor is a single form whose
    rows may be new or existing; splitting it would push that branch into every caller.
    """
    upsertChallengePrize(
      orgId: ID!
      challengeId: ID!
      prizeId: ID
      trackId: ID
      rank: Int
      title: String
      description: String
      valueLabel: String
      position: Int
    ): ChallengePrize!
    deleteChallengePrize(orgId: ID!, prizeId: ID!): Boolean!

    upsertChallengeFaq(
      orgId: ID!
      challengeId: ID!
      faqId: ID
      question: String
      answer: String
      position: Int
    ): ChallengeFaq!
    deleteChallengeFaq(orgId: ID!, faqId: ID!): Boolean!
  }
`;
