/* eslint-disable */
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] }
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  | T
  | {
      [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never
    }
import { TypedDocumentNode as DocumentNode } from "@graphql-typed-document-node/core"
export type ChallengeAdministrativeStatus =
  "ARCHIVED" | "CANCELLED" | "DRAFT" | "PUBLISHED"

export type ChallengeOperationalPhase =
  | "ARCHIVED"
  | "AWAITING_RESULTS"
  | "CANCELLED"
  | "DRAFT"
  | "JUDGING"
  | "REGISTRATION_CLOSED"
  | "REGISTRATION_OPEN"
  | "RESULTS_PUBLISHED"
  | "SUBMISSIONS_CLOSED"
  | "SUBMISSIONS_OPEN"
  | "TEAM_FORMATION"
  | "UPCOMING"

export type ChallengeRegistrationMode = "CLOSED" | "INVITE_ONLY" | "OPEN"

export type ChallengeRoundScheduleInput = {
  judgingClosesAt?: string | null | undefined
  judgingOpensAt?: string | null | undefined
  name: string
  plannedResultsAt?: string | null | undefined
  sequence: number
  submissionClosesAt?: string | null | undefined
  submissionOpensAt?: string | null | undefined
}

export type ChallengeVisibility = "PRIVATE" | "PUBLIC"

export type DisqualificationHandling =
  /** Omit disqualified submissions from the ranking entirely. */
  | "EXCLUDE"
  /** Keep them visible, ranked below every eligible submission. */
  | "RANK_LAST"

export type JudgeNormalization =
  | "NONE"
  /** Rescale each judge's scores to correct for harshness. Never applied implicitly. */
  | "Z_SCORE"

export type JudgingMethod =
  /** Every criterion weighted equally, then the mean across judges. */
  | "MEAN"
  /** Criterion weights applied, then the median across judges. */
  | "MEDIAN"
  /** Criterion weights applied, then a mean across judges after trimming both ends. */
  | "TRIMMED_MEAN"
  /** Rubric criterion weights applied per card, then the mean across judges. */
  | "WEIGHTED_MEAN"

export type MatchmakingKind = "SOLO" | "TEAM"

export type MissingScoreTreatment =
  /** The criterion leaves the calculation; the rest are re-normalised. */
  | "IGNORE"
  /** A missing required criterion blocks publication. */
  | "INCOMPLETE"
  /** A missing score counts as the criterion minimum and keeps its weight. */
  | "TREAT_AS_MINIMUM"

/**
 * Mirrors the domain union in `domain/notification/entities/Notification.ts`. Closed on
 * purpose: the client groups, icons and prioritises by category, so an unrecognised value has
 * no sensible rendering.
 */
export type NotificationCategory =
  | "ACCOUNT_SECURITY"
  | "ANNOUNCEMENT"
  | "DEADLINE_APPROACHING"
  | "JUDGE_ASSIGNED"
  | "ORGANIZATION_LIFECYCLE"
  | "REGISTRATION_DECIDED"
  | "RESULTS_PUBLISHED"
  | "SCORECARD_DUE"
  | "SUBMISSION_REOPENED"
  | "TEAM_INVITATION"
  | "TEAM_JOIN_REQUEST"

export type OAuthProvider = "GITHUB" | "GOOGLE"

export type OrgRole = "ADMIN" | "COMMUNITY_MEMBER" | "OWNER" | "STAFF"

/**
 * Mirrors the domain union in `domain/organization/entities/Org.ts`. `CLOSED` is terminal
 * (§20.3) and must be listed here: `closeOrganization` returns `Organization!`, so a missing
 * member would let the mutation commit and then fail while serialising its own response, and
 * every later read of that organization would fail too. `test/contract/enumParity` pins the
 * two definitions together.
 */
export type OrgStatus =
  "ACTIVE" | "CLOSED" | "PENDING_ACTIVATION" | "REJECTED" | "SUSPENDED"

export type OrgVisibility = "PRIVATE" | "PUBLIC"

export type ParticipantStatus =
  "ACTIVE" | "DISQUALIFIED" | "SUSPENDED" | "WITHDRAWN"

export type RegistrationFieldInput = {
  key: string
  label: string
  maximumLength?: number | null | undefined
  options?: Array<string> | null | undefined
  required: boolean
  type: RegistrationFieldType
}

export type RegistrationFieldType =
  "BOOLEAN" | "MULTI_SELECT" | "SELECT" | "TEXT" | "TEXTAREA"

export type RegistrationStatus =
  | "APPROVED"
  | "DRAFT"
  | "REJECTED"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "WAITLISTED"
  | "WITHDRAWN"

export type RubricCriterionInput = {
  description?: string | null | undefined
  maxScore: number
  minimumScore?: number | null | undefined
  name: string
  precision?: number | null | undefined
  required?: boolean | null | undefined
  sortOrder?: number | null | undefined
  weight?: number | null | undefined
}

export type TeamStatus =
  "ACTIVE" | "DISQUALIFIED" | "FORMING" | "LOCKED" | "WITHDRAWN"

export type TieBreakRule =
  | "AGGREGATE_SCORE_DESC"
  | "HIGHEST_SINGLE_SCORE_DESC"
  | "JUDGE_COUNT_DESC"
  | "LOWEST_SINGLE_SCORE_DESC"
  | "MEDIAN_SCORE_DESC"
  | "SUBMISSION_ID_ASC"

export type ChallengeBySlugQueryVariables = Exact<{
  orgId: string | number
  slug: string
}>

export type ChallengeBySlugQuery = {
  challengeBySlug: {
    id: string
    orgId: string
    title: string
    slug: string
    description: string | null
    administrativeStatus: ChallengeAdministrativeStatus
    operationalPhase: ChallengeOperationalPhase
    visibility: ChallengeVisibility
    timezone: string
    registrationMode: ChallengeRegistrationMode
    registrationApprovalRequired: boolean
    registrationOpensAt: string | null
    registrationClosesAt: string | null
    teamFormationOpensAt: string | null
    teamFormationClosesAt: string | null
    startsAt: string | null
    endsAt: string | null
    submissionDeadline: string | null
    tags: Array<string>
    allowMultipleTeams: boolean
    resultsPublic: boolean
    submissionsPublic: boolean
    maxTeamSize: number
    scheduleVersion: number
    version: number
    createdAt: string
  } | null
}

export type PublicChallengeBySlugQueryVariables = Exact<{
  orgSlug: string
  challengeSlug: string
}>

export type PublicChallengeBySlugQuery = {
  publicChallengeBySlug: {
    id: string
    orgId: string
    title: string
    slug: string
    description: string | null
    administrativeStatus: ChallengeAdministrativeStatus
    operationalPhase: ChallengeOperationalPhase
    visibility: ChallengeVisibility
    timezone: string
    registrationMode: ChallengeRegistrationMode
    registrationApprovalRequired: boolean
    registrationOpensAt: string | null
    registrationClosesAt: string | null
    teamFormationOpensAt: string | null
    teamFormationClosesAt: string | null
    startsAt: string | null
    endsAt: string | null
    submissionDeadline: string | null
    tags: Array<string>
    allowMultipleTeams: boolean
    resultsPublic: boolean
    submissionsPublic: boolean
    maxTeamSize: number
    scheduleVersion: number
    version: number
    createdAt: string
  } | null
}

export type RubricQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type RubricQuery = {
  rubric: {
    id: string
    orgId: string
    challengeId: string
    roundId: string
    versionNumber: number
    status: string
    name: string
    activatedAt: string | null
    createdAt: string
    criteria: Array<{
      id: string
      name: string
      description: string | null
      minimumScore: number
      maxScore: number
      precision: number
      required: boolean
      weight: number
      sortOrder: number
    }>
  } | null
}

export type JudgeAssignmentsQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type JudgeAssignmentsQuery = {
  judgeAssignments: Array<{
    id: string
    orgId: string
    challengeId: string
    userId: string
    submissionId: string | null
    status: string
    conflictStatus: string
    conflictReason: string | null
    createdAt: string
  }>
}

export type MyJudgeAssignmentsQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type MyJudgeAssignmentsQuery = {
  myJudgeAssignments: Array<{
    id: string
    orgId: string
    challengeId: string
    userId: string
    submissionId: string | null
    status: string
    conflictStatus: string
    conflictReason: string | null
    createdAt: string
  }>
}

export type AuditLogQueryVariables = Exact<{
  orgId: string | number
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type AuditLogQuery = {
  auditLog: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        orgId: string | null
        actorUserId: string | null
        action: string
        entityType: string
        entityId: string
        diff: unknown
        createdAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type PlatformAuditLogQueryVariables = Exact<{
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type PlatformAuditLogQuery = {
  platformAuditLog: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        orgId: string | null
        actorUserId: string | null
        action: string
        entityType: string
        entityId: string
        diff: unknown
        createdAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type MatchmakingPostsQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  after?: string | null | undefined
  first?: number | null | undefined
  activeOnly?: boolean | null | undefined
}>

export type MatchmakingPostsQuery = {
  matchmakingPosts: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        orgId: string
        challengeId: string
        authorId: string
        teamId: string | null
        kind: MatchmakingKind
        title: string
        body: string
        skills: Array<string>
        openRoles: Array<string>
        active: boolean
        createdAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type SubmissionAssetsQueryVariables = Exact<{
  orgId: string | number
  submissionId: string | number
}>

export type SubmissionAssetsQuery = {
  submissionAssets: Array<{
    id: string
    submissionId: string
    status: string
    sortOrder: number
    secureUrl: string | null
    publicId: string | null
    width: number | null
    height: number | null
    errorMessage: string | null
  }>
}

export type AllSupportTicketsQueryVariables = Exact<{
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type AllSupportTicketsQuery = {
  allSupportTickets: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        userId: string
        type: string
        title: string
        description: string
        status: string
        internalNotes: string | null
        createdAt: string
        updatedAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type DefineRubricMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  roundId?: string | number | null | undefined
  name: string
  criteria: Array<RubricCriterionInput> | RubricCriterionInput
}>

export type DefineRubricMutation = {
  defineRubric: {
    id: string
    status: string
    versionNumber: number
    name: string
    criteria: Array<{
      id: string
      name: string
      description: string | null
      minimumScore: number
      maxScore: number
      precision: number
      required: boolean
      weight: number
      sortOrder: number
    }>
  }
}

export type ActivateRubricMutationVariables = Exact<{
  orgId: string | number
  rubricId: string | number
  reason?: string | null | undefined
}>

export type ActivateRubricMutation = {
  activateRubric: {
    id: string
    status: string
    versionNumber: number
    activatedAt: string | null
  }
}

export type ReopenScorecardMutationVariables = Exact<{
  orgId: string | number
  scorecardId: string | number
  expectedVersion: number
  reason: string
}>

export type ReopenScorecardMutation = { reopenScorecard: boolean }

export type AssignJudgeMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  judgeUserId: string | number
  submissionId?: string | number | null | undefined
}>

export type AssignJudgeMutation = {
  assignJudge: {
    id: string
    userId: string
    submissionId: string | null
    challengeId: string
    status: string
    conflictStatus: string
  }
}

export type PostMatchmakingListingMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  kind: MatchmakingKind
  title: string
  body: string
  skills?: Array<string> | string | null | undefined
  openRoles?: Array<string> | string | null | undefined
  teamId?: string | number | null | undefined
}>

export type PostMatchmakingListingMutation = {
  postMatchmakingListing: {
    id: string
    kind: MatchmakingKind
    title: string
    body: string
    skills: Array<string>
    openRoles: Array<string>
    active: boolean
    teamId: string | null
    authorId: string
    createdAt: string
  }
}

export type WithdrawMatchmakingListingMutationVariables = Exact<{
  orgId: string | number
  postId: string | number
}>

export type WithdrawMatchmakingListingMutation = {
  withdrawMatchmakingListing: boolean
}

export type RemoveSubmissionImageMutationVariables = Exact<{
  orgId: string | number
  assetId: string | number
}>

export type RemoveSubmissionImageMutation = { removeSubmissionImage: boolean }

export type UpdateSupportTicketStatusMutationVariables = Exact<{
  ticketId: string | number
  status: string
  internalNotes?: string | null | undefined
}>

export type UpdateSupportTicketStatusMutation = {
  updateSupportTicketStatus: {
    id: string
    status: string
    internalNotes: string | null
    updatedAt: string
  }
}

export type ChallengeFieldsFragment = {
  id: string
  orgId: string
  title: string
  slug: string
  description: string | null
  administrativeStatus: ChallengeAdministrativeStatus
  operationalPhase: ChallengeOperationalPhase
  visibility: ChallengeVisibility
  timezone: string
  registrationMode: ChallengeRegistrationMode
  registrationApprovalRequired: boolean
  registrationOpensAt: string | null
  registrationClosesAt: string | null
  teamFormationOpensAt: string | null
  teamFormationClosesAt: string | null
  startsAt: string | null
  endsAt: string | null
  submissionDeadline: string | null
  tags: Array<string>
  allowMultipleTeams: boolean
  resultsPublic: boolean
  submissionsPublic: boolean
  maxTeamSize: number
  scheduleVersion: number
  version: number
  createdAt: string
}

export type PublicChallengesQueryVariables = Exact<{
  orgId?: string | number | null | undefined
  search?: string | null | undefined
  tag?: string | null | undefined
  tagsAny?: Array<string> | string | null | undefined
  administrativeStatus?: ChallengeAdministrativeStatus | null | undefined
  startsAfter?: string | null | undefined
  startsBefore?: string | null | undefined
  endsAfter?: string | null | undefined
  endsBefore?: string | null | undefined
  registrationOpenOnly?: boolean | null | undefined
  submissionsOpenOnly?: boolean | null | undefined
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type PublicChallengesQuery = {
  publicChallenges: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        orgId: string
        title: string
        slug: string
        description: string | null
        administrativeStatus: ChallengeAdministrativeStatus
        operationalPhase: ChallengeOperationalPhase
        visibility: ChallengeVisibility
        timezone: string
        registrationMode: ChallengeRegistrationMode
        registrationApprovalRequired: boolean
        registrationOpensAt: string | null
        registrationClosesAt: string | null
        teamFormationOpensAt: string | null
        teamFormationClosesAt: string | null
        startsAt: string | null
        endsAt: string | null
        submissionDeadline: string | null
        tags: Array<string>
        allowMultipleTeams: boolean
        resultsPublic: boolean
        submissionsPublic: boolean
        maxTeamSize: number
        scheduleVersion: number
        version: number
        createdAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type ChallengeQueryVariables = Exact<{
  id: string | number
}>

export type ChallengeQuery = {
  challenge: {
    id: string
    orgId: string
    title: string
    slug: string
    description: string | null
    administrativeStatus: ChallengeAdministrativeStatus
    operationalPhase: ChallengeOperationalPhase
    visibility: ChallengeVisibility
    timezone: string
    registrationMode: ChallengeRegistrationMode
    registrationApprovalRequired: boolean
    registrationOpensAt: string | null
    registrationClosesAt: string | null
    teamFormationOpensAt: string | null
    teamFormationClosesAt: string | null
    startsAt: string | null
    endsAt: string | null
    submissionDeadline: string | null
    tags: Array<string>
    allowMultipleTeams: boolean
    resultsPublic: boolean
    submissionsPublic: boolean
    maxTeamSize: number
    scheduleVersion: number
    version: number
    createdAt: string
  } | null
}

export type OrgChallengesQueryVariables = Exact<{
  orgId: string | number
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type OrgChallengesQuery = {
  orgChallenges: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        orgId: string
        title: string
        slug: string
        description: string | null
        administrativeStatus: ChallengeAdministrativeStatus
        operationalPhase: ChallengeOperationalPhase
        visibility: ChallengeVisibility
        timezone: string
        registrationMode: ChallengeRegistrationMode
        registrationApprovalRequired: boolean
        registrationOpensAt: string | null
        registrationClosesAt: string | null
        teamFormationOpensAt: string | null
        teamFormationClosesAt: string | null
        startsAt: string | null
        endsAt: string | null
        submissionDeadline: string | null
        tags: Array<string>
        allowMultipleTeams: boolean
        resultsPublic: boolean
        submissionsPublic: boolean
        maxTeamSize: number
        scheduleVersion: number
        version: number
        createdAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type CreateChallengeMutationVariables = Exact<{
  orgId: string | number
  title: string
  slug?: string | null | undefined
  description?: string | null | undefined
}>

export type CreateChallengeMutation = {
  createChallenge: {
    id: string
    orgId: string
    title: string
    slug: string
    description: string | null
    administrativeStatus: ChallengeAdministrativeStatus
    operationalPhase: ChallengeOperationalPhase
    visibility: ChallengeVisibility
    timezone: string
    registrationMode: ChallengeRegistrationMode
    registrationApprovalRequired: boolean
    registrationOpensAt: string | null
    registrationClosesAt: string | null
    teamFormationOpensAt: string | null
    teamFormationClosesAt: string | null
    startsAt: string | null
    endsAt: string | null
    submissionDeadline: string | null
    tags: Array<string>
    allowMultipleTeams: boolean
    resultsPublic: boolean
    submissionsPublic: boolean
    maxTeamSize: number
    scheduleVersion: number
    version: number
    createdAt: string
  }
}

export type UpdateChallengeMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  title?: string | null | undefined
  description?: string | null | undefined
  visibility?: ChallengeVisibility | null | undefined
  timezone?: string | null | undefined
  registrationMode?: ChallengeRegistrationMode | null | undefined
  registrationApprovalRequired?: boolean | null | undefined
  registrationOpensAt?: string | null | undefined
  registrationClosesAt?: string | null | undefined
  teamFormationOpensAt?: string | null | undefined
  teamFormationClosesAt?: string | null | undefined
  startsAt?: string | null | undefined
  endsAt?: string | null | undefined
  submissionDeadline?: string | null | undefined
  tags?: Array<string> | string | null | undefined
  allowMultipleTeams?: boolean | null | undefined
  resultsPublic?: boolean | null | undefined
  submissionsPublic?: boolean | null | undefined
  maxTeamSize?: number | null | undefined
}>

export type UpdateChallengeMutation = {
  updateChallenge: {
    id: string
    orgId: string
    title: string
    slug: string
    description: string | null
    administrativeStatus: ChallengeAdministrativeStatus
    operationalPhase: ChallengeOperationalPhase
    visibility: ChallengeVisibility
    timezone: string
    registrationMode: ChallengeRegistrationMode
    registrationApprovalRequired: boolean
    registrationOpensAt: string | null
    registrationClosesAt: string | null
    teamFormationOpensAt: string | null
    teamFormationClosesAt: string | null
    startsAt: string | null
    endsAt: string | null
    submissionDeadline: string | null
    tags: Array<string>
    allowMultipleTeams: boolean
    resultsPublic: boolean
    submissionsPublic: boolean
    maxTeamSize: number
    scheduleVersion: number
    version: number
    createdAt: string
  }
}

export type PublishChallengeMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type PublishChallengeMutation = {
  publishChallenge: {
    id: string
    orgId: string
    title: string
    slug: string
    description: string | null
    administrativeStatus: ChallengeAdministrativeStatus
    operationalPhase: ChallengeOperationalPhase
    visibility: ChallengeVisibility
    timezone: string
    registrationMode: ChallengeRegistrationMode
    registrationApprovalRequired: boolean
    registrationOpensAt: string | null
    registrationClosesAt: string | null
    teamFormationOpensAt: string | null
    teamFormationClosesAt: string | null
    startsAt: string | null
    endsAt: string | null
    submissionDeadline: string | null
    tags: Array<string>
    allowMultipleTeams: boolean
    resultsPublic: boolean
    submissionsPublic: boolean
    maxTeamSize: number
    scheduleVersion: number
    version: number
    createdAt: string
  }
}

export type PushChallengeDeadlineMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  newDeadline: string
  expectedVersion: number
  reason: string
}>

export type PushChallengeDeadlineMutation = {
  pushChallengeDeadline: {
    id: string
    orgId: string
    title: string
    slug: string
    description: string | null
    administrativeStatus: ChallengeAdministrativeStatus
    operationalPhase: ChallengeOperationalPhase
    visibility: ChallengeVisibility
    timezone: string
    registrationMode: ChallengeRegistrationMode
    registrationApprovalRequired: boolean
    registrationOpensAt: string | null
    registrationClosesAt: string | null
    teamFormationOpensAt: string | null
    teamFormationClosesAt: string | null
    startsAt: string | null
    endsAt: string | null
    submissionDeadline: string | null
    tags: Array<string>
    allowMultipleTeams: boolean
    resultsPublic: boolean
    submissionsPublic: boolean
    maxTeamSize: number
    scheduleVersion: number
    version: number
    createdAt: string
  }
}

export type ArchiveChallengeMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type ArchiveChallengeMutation = {
  archiveChallenge: {
    id: string
    orgId: string
    title: string
    slug: string
    description: string | null
    administrativeStatus: ChallengeAdministrativeStatus
    operationalPhase: ChallengeOperationalPhase
    visibility: ChallengeVisibility
    timezone: string
    registrationMode: ChallengeRegistrationMode
    registrationApprovalRequired: boolean
    registrationOpensAt: string | null
    registrationClosesAt: string | null
    teamFormationOpensAt: string | null
    teamFormationClosesAt: string | null
    startsAt: string | null
    endsAt: string | null
    submissionDeadline: string | null
    tags: Array<string>
    allowMultipleTeams: boolean
    resultsPublic: boolean
    submissionsPublic: boolean
    maxTeamSize: number
    scheduleVersion: number
    version: number
    createdAt: string
  }
}

export type MyNotificationsQueryVariables = Exact<{
  after?: string | null | undefined
  first?: number | null | undefined
  unreadOnly?: boolean | null | undefined
  category?: NotificationCategory | null | undefined
}>

export type MyNotificationsQuery = {
  myNotifications: {
    unreadCount: number
    edges: Array<{
      cursor: string
      node: {
        id: string
        orgId: string | null
        challengeId: string | null
        category: NotificationCategory
        title: string
        body: string | null
        linkPath: string | null
        readAt: string | null
        createdAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type UnreadNotificationCountQueryVariables = Exact<{
  [key: string]: never
}>

export type UnreadNotificationCountQuery = { unreadNotificationCount: number }

export type MarkNotificationReadMutationVariables = Exact<{
  notificationId: string | number
}>

export type MarkNotificationReadMutation = {
  markNotificationRead: { unreadCount: number }
}

export type MarkAllNotificationsReadMutationVariables = Exact<{
  [key: string]: never
}>

export type MarkAllNotificationsReadMutation = {
  markAllNotificationsRead: number
}

export type SavedChallengesQueryVariables = Exact<{
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type SavedChallengesQuery = {
  savedChallenges: Array<{
    id: string
    challengeId: string
    createdAt: string
    challenge: {
      id: string
      orgId: string
      title: string
      slug: string
      description: string | null
      operationalPhase: ChallengeOperationalPhase
      administrativeStatus: ChallengeAdministrativeStatus
      submissionDeadline: string | null
      timezone: string
    } | null
  }>
}

export type SaveChallengeMutationVariables = Exact<{
  challengeId: string | number
}>

export type SaveChallengeMutation = { saveChallenge: boolean }

export type UnsaveChallengeMutationVariables = Exact<{
  challengeId: string | number
}>

export type UnsaveChallengeMutation = { unsaveChallenge: boolean }

export type ChallengePrizesQueryVariables = Exact<{
  challengeId: string | number
}>

export type ChallengePrizesQuery = {
  challengePrizes: Array<{
    id: string
    trackId: string | null
    rank: number
    title: string
    description: string | null
    valueLabel: string | null
    position: number
  }>
}

export type ChallengeFaqsQueryVariables = Exact<{
  challengeId: string | number
}>

export type ChallengeFaqsQuery = {
  challengeFaqs: Array<{
    id: string
    question: string
    answer: string
    position: number
  }>
}

export type UpsertChallengePrizeMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  prizeId?: string | number | null | undefined
  trackId?: string | number | null | undefined
  rank?: number | null | undefined
  title?: string | null | undefined
  description?: string | null | undefined
  valueLabel?: string | null | undefined
  position?: number | null | undefined
}>

export type UpsertChallengePrizeMutation = {
  upsertChallengePrize: {
    id: string
    trackId: string | null
    rank: number
    title: string
    description: string | null
    valueLabel: string | null
    position: number
  }
}

export type DeleteChallengePrizeMutationVariables = Exact<{
  orgId: string | number
  prizeId: string | number
}>

export type DeleteChallengePrizeMutation = { deleteChallengePrize: boolean }

export type UpsertChallengeFaqMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  faqId?: string | number | null | undefined
  question?: string | null | undefined
  answer?: string | null | undefined
  position?: number | null | undefined
}>

export type UpsertChallengeFaqMutation = {
  upsertChallengeFaq: {
    id: string
    question: string
    answer: string
    position: number
  }
}

export type DeleteChallengeFaqMutationVariables = Exact<{
  orgId: string | number
  faqId: string | number
}>

export type DeleteChallengeFaqMutation = { deleteChallengeFaq: boolean }

export type MeQueryVariables = Exact<{ [key: string]: never }>

export type MeQuery = {
  me: {
    id: string
    email: string | null
    displayName: string
    bio: string | null
    skills: Array<string>
    avatarUrl: string | null
    linkedInUrl: string | null
    githubUrl: string | null
    twitterUrl: string | null
    emailVerified: boolean
    isSuperadmin: boolean
    pendingEmailHint: string | null
    createdAt: string
    accountDeletion: {
      pending: boolean
      requestedAt: string | null
      scheduledFor: string | null
    } | null
  } | null
}

export type MyMembershipsQueryVariables = Exact<{ [key: string]: never }>

export type MyMembershipsQuery = {
  myMemberships: Array<{
    id: string
    orgId: string
    userId: string
    role: OrgRole
    status: string
    version: number
    joinedAt: string | null
    leftAt: string | null
    createdAt: string
  }>
}

export type PublicUserQueryVariables = Exact<{
  id: string | number
}>

export type PublicUserQuery = {
  publicUser: {
    id: string
    displayName: string
    bio: string | null
    skills: Array<string>
    avatarUrl: string | null
    githubUrl: string | null
  } | null
}

export type RegisterMutationVariables = Exact<{
  email: string
  password: string
  displayName: string
  captchaToken?: string | null | undefined
}>

export type RegisterMutation = {
  register: {
    user: {
      id: string
      email: string | null
      displayName: string
      emailVerified: boolean
      isSuperadmin: boolean
    }
  }
}

export type LoginMutationVariables = Exact<{
  email: string
  password: string
  captchaToken?: string | null | undefined
}>

export type LoginMutation = {
  login: {
    user: {
      id: string
      email: string | null
      displayName: string
      emailVerified: boolean
      isSuperadmin: boolean
    }
  }
}

export type LogoutMutationVariables = Exact<{ [key: string]: never }>

export type LogoutMutation = { logout: boolean }

export type LogoutAllMutationVariables = Exact<{ [key: string]: never }>

export type LogoutAllMutation = { logoutAll: boolean }

export type UpdateProfileMutationVariables = Exact<{
  displayName?: string | null | undefined
  bio?: string | null | undefined
  skills?: Array<string> | string | null | undefined
  linkedInUrl?: string | null | undefined
  githubUrl?: string | null | undefined
  twitterUrl?: string | null | undefined
}>

export type UpdateProfileMutation = {
  updateProfile: {
    id: string
    displayName: string
    bio: string | null
    skills: Array<string>
    avatarUrl: string | null
    linkedInUrl: string | null
    githubUrl: string | null
    twitterUrl: string | null
    emailVerified: boolean
  }
}

export type RequestEmailVerificationCodeMutationVariables = Exact<{
  email: string
}>

export type RequestEmailVerificationCodeMutation = {
  requestEmailVerificationCode: {
    ok: boolean
    challengeId: string | null
    retryAfterSeconds: number
    nextRequestAt: string
  }
}

export type VerifyEmailCodeMutationVariables = Exact<{
  challengeId: string | number
  code: string
}>

export type VerifyEmailCodeMutation = { verifyEmailCode: boolean }

export type RequestPasswordResetCodeMutationVariables = Exact<{
  email: string
}>

export type RequestPasswordResetCodeMutation = {
  requestPasswordResetCode: {
    ok: boolean
    challengeId: string | null
    retryAfterSeconds: number
    nextRequestAt: string
  }
}

export type SetLastUsedOrganizationMutationVariables = Exact<{
  orgId: string | number
}>

export type SetLastUsedOrganizationMutation = {
  setLastUsedOrganization: boolean
}

export type InitiateOAuthMutationVariables = Exact<{
  provider: OAuthProvider
}>

export type InitiateOAuthMutation = {
  initiateOAuth: { authorizationUrl: string; state: string }
}

export type MySessionsQueryVariables = Exact<{ [key: string]: never }>

export type MySessionsQuery = {
  mySessions: Array<{
    reference: string
    current: boolean
    createdAt: string
    lastSeenAt: string
    expiresAt: string
    clientLabel: string
    networkLabel: string
  }>
}

export type MyLoginMethodsQueryVariables = Exact<{ [key: string]: never }>

export type MyLoginMethodsQuery = {
  myLoginMethods: {
    hasPassword: boolean
    canUnlinkProvider: boolean
    providers: Array<{ provider: OAuthProvider; linkedAt: string }>
  } | null
}

export type ChangePasswordMutationVariables = Exact<{
  currentPassword: string
  newPassword: string
}>

export type ChangePasswordMutation = { changePassword: boolean }

export type RevokeSessionMutationVariables = Exact<{
  reference: string | number
}>

export type RevokeSessionMutation = { revokeSession: boolean }

export type RequestEmailChangeMutationVariables = Exact<{
  newEmail: string
  currentPassword?: string | null | undefined
}>

export type RequestEmailChangeMutation = {
  requestEmailChange: {
    ok: boolean
    expiresAt: string
    pendingEmailHint: string
  }
}

export type ConfirmEmailChangeMutationVariables = Exact<{
  challengeId: string | number
  code: string
}>

export type ConfirmEmailChangeMutation = {
  confirmEmailChange: {
    id: string
    email: string | null
    emailVerified: boolean
    pendingEmailHint: string | null
  }
}

export type LinkOAuthProviderMutationVariables = Exact<{
  provider: OAuthProvider
  currentPassword?: string | null | undefined
}>

export type LinkOAuthProviderMutation = {
  linkOAuthProvider: { authorizationUrl: string }
}

export type UnlinkOAuthProviderMutationVariables = Exact<{
  provider: OAuthProvider
  currentPassword?: string | null | undefined
}>

export type UnlinkOAuthProviderMutation = {
  unlinkOAuthProvider: {
    hasPassword: boolean
    canUnlinkProvider: boolean
    providers: Array<{ provider: OAuthProvider; linkedAt: string }>
  }
}

export type RequestAccountDeletionMutationVariables = Exact<{
  reason?: string | null | undefined
  currentPassword?: string | null | undefined
}>

export type RequestAccountDeletionMutation = {
  requestAccountDeletion: {
    pending: boolean
    requestedAt: string | null
    scheduledFor: string | null
  }
}

export type CancelAccountDeletionMutationVariables = Exact<{
  [key: string]: never
}>

export type CancelAccountDeletionMutation = { cancelAccountDeletion: boolean }

export type InvitationCodesQueryVariables = Exact<{
  orgId: string | number
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type InvitationCodesQuery = {
  invitationCodes: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        orgId: string
        codePrefix: string
        role: OrgRole
        maxUses: number
        usesCount: number
        expiresAt: string | null
        createdAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type PendingDirectInvitationsQueryVariables = Exact<{
  orgId: string | number
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type PendingDirectInvitationsQuery = {
  pendingDirectInvitations: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        orgId: string
        email: string
        role: OrgRole
        expiresAt: string
        createdAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type CheckInvitationCodeQueryVariables = Exact<{
  code: string
}>

export type CheckInvitationCodeQuery = {
  checkInvitationCode: { valid: boolean; orgName: string | null }
}

export type CreateInvitationCodeMutationVariables = Exact<{
  orgId: string | number
  maxUses: number
  expiresAt?: string | null | undefined
  role?: OrgRole | null | undefined
}>

export type CreateInvitationCodeMutation = {
  createInvitationCode: { id: string; code: string; codePrefix: string }
}

export type RevokeInvitationCodeMutationVariables = Exact<{
  orgId: string | number
  codeId: string | number
}>

export type RevokeInvitationCodeMutation = { revokeInvitationCode: boolean }

export type RedeemInvitationCodeMutationVariables = Exact<{
  code: string
}>

export type RedeemInvitationCodeMutation = {
  redeemInvitationCode: {
    orgId: string
    membershipId: string
    alreadyMember: boolean
  }
}

export type SendDirectInvitationMutationVariables = Exact<{
  orgId: string | number
  email: string
  role?: OrgRole | null | undefined
}>

export type SendDirectInvitationMutation = {
  sendDirectInvitation: {
    id: string
    email: string
    role: OrgRole
    expiresAt: string
  }
}

export type AcceptDirectInvitationMutationVariables = Exact<{
  token: string
}>

export type AcceptDirectInvitationMutation = {
  acceptDirectInvitation: {
    orgId: string
    membershipId: string
    alreadyMember: boolean
  }
}

export type RevokeDirectInvitationMutationVariables = Exact<{
  orgId: string | number
  invitationId: string | number
}>

export type RevokeDirectInvitationMutation = { revokeDirectInvitation: boolean }

export type JudgingPolicyFieldsFragment = {
  id: string
  roundId: string
  versionNumber: number
  status: string
  method: JudgingMethod
  trimFraction: number
  minimumCompletedJudges: number
  missingScoreTreatment: MissingScoreTreatment
  judgeNormalization: JudgeNormalization
  tieBreakSequence: Array<TieBreakRule>
  decimalPlaces: number
  disqualificationHandling: DisqualificationHandling
  finalistCount: number | null
  blindJudging: boolean
  activatedAt: string | null
  createdAt: string
}

export type JudgingPolicyQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  roundId?: string | number | null | undefined
}>

export type JudgingPolicyQuery = {
  judgingPolicy: {
    active: {
      id: string
      roundId: string
      versionNumber: number
      status: string
      method: JudgingMethod
      trimFraction: number
      minimumCompletedJudges: number
      missingScoreTreatment: MissingScoreTreatment
      judgeNormalization: JudgeNormalization
      tieBreakSequence: Array<TieBreakRule>
      decimalPlaces: number
      disqualificationHandling: DisqualificationHandling
      finalistCount: number | null
      blindJudging: boolean
      activatedAt: string | null
      createdAt: string
    } | null
    draft: {
      id: string
      roundId: string
      versionNumber: number
      status: string
      method: JudgingMethod
      trimFraction: number
      minimumCompletedJudges: number
      missingScoreTreatment: MissingScoreTreatment
      judgeNormalization: JudgeNormalization
      tieBreakSequence: Array<TieBreakRule>
      decimalPlaces: number
      disqualificationHandling: DisqualificationHandling
      finalistCount: number | null
      blindJudging: boolean
      activatedAt: string | null
      createdAt: string
    } | null
    effective: {
      id: string
      roundId: string
      versionNumber: number
      status: string
      method: JudgingMethod
      trimFraction: number
      minimumCompletedJudges: number
      missingScoreTreatment: MissingScoreTreatment
      judgeNormalization: JudgeNormalization
      tieBreakSequence: Array<TieBreakRule>
      decimalPlaces: number
      disqualificationHandling: DisqualificationHandling
      finalistCount: number | null
      blindJudging: boolean
      activatedAt: string | null
      createdAt: string
    } | null
  }
}

export type DefineJudgingPolicyMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  roundId?: string | number | null | undefined
  method?: JudgingMethod | null | undefined
  trimFraction?: number | null | undefined
  minimumCompletedJudges?: number | null | undefined
  missingScoreTreatment?: MissingScoreTreatment | null | undefined
  judgeNormalization?: JudgeNormalization | null | undefined
  tieBreakSequence?: Array<TieBreakRule> | TieBreakRule | null | undefined
  decimalPlaces?: number | null | undefined
  disqualificationHandling?: DisqualificationHandling | null | undefined
  finalistCount?: number | null | undefined
  blindJudging?: boolean | null | undefined
}>

export type DefineJudgingPolicyMutation = {
  defineJudgingPolicy: {
    id: string
    roundId: string
    versionNumber: number
    status: string
    method: JudgingMethod
    trimFraction: number
    minimumCompletedJudges: number
    missingScoreTreatment: MissingScoreTreatment
    judgeNormalization: JudgeNormalization
    tieBreakSequence: Array<TieBreakRule>
    decimalPlaces: number
    disqualificationHandling: DisqualificationHandling
    finalistCount: number | null
    blindJudging: boolean
    activatedAt: string | null
    createdAt: string
  }
}

export type ActivateJudgingPolicyMutationVariables = Exact<{
  orgId: string | number
  policyId: string | number
  reason?: string | null | undefined
}>

export type ActivateJudgingPolicyMutation = {
  activateJudgingPolicy: {
    id: string
    roundId: string
    versionNumber: number
    status: string
    method: JudgingMethod
    trimFraction: number
    minimumCompletedJudges: number
    missingScoreTreatment: MissingScoreTreatment
    judgeNormalization: JudgeNormalization
    tieBreakSequence: Array<TieBreakRule>
    decimalPlaces: number
    disqualificationHandling: DisqualificationHandling
    finalistCount: number | null
    blindJudging: boolean
    activatedAt: string | null
    createdAt: string
  }
}

export type CreateMediaUploadIntentMutationVariables = Exact<{
  orgId: string | number
  submissionId: string | number
}>

export type CreateMediaUploadIntentMutation = {
  createMediaUploadIntent: {
    intentId: string
    expiresAt: string
    upload: {
      cloudName: string
      apiKey: string
      timestamp: number
      publicId: string
      folder: string
      signature: string
      eager: string | null
      resourceType: string
      allowedFormats: string
      maxFileSize: number
    }
  }
}

export type CompleteMediaUploadMutationVariables = Exact<{
  intentId: string | number
  publicId: string
  version: number
  signature: string
}>

export type CompleteMediaUploadMutation = {
  completeMediaUpload: { assetId: string; secureUrl: string }
}

export type FinalizeSubmissionMutationVariables = Exact<{
  orgId: string | number
  submissionId: string | number
  reason?: string | null | undefined
}>

export type FinalizeSubmissionMutation = {
  finalizeSubmission: {
    revisionId: string
    submissionId: string
    revisionNumber: number
    status: string
    submittedAt: string
    submittedByUserId: string
    submissionType: string
    snapshot: unknown
    rosterSnapshot: unknown
    reason: string | null
  }
}

export type SubmissionReceiptQueryVariables = Exact<{
  orgId: string | number
  submissionId: string | number
  revisionNumber?: number | null | undefined
}>

export type SubmissionReceiptQuery = {
  submissionReceipt: {
    revisionId: string
    submissionId: string
    revisionNumber: number
    status: string
    submittedAt: string
    submittedByUserId: string
    submissionType: string
    snapshot: unknown
    rosterSnapshot: unknown
    reason: string | null
  } | null
}

export type ReopenSubmissionMutationVariables = Exact<{
  orgId: string | number
  submissionId: string | number
  reason: string
}>

export type ReopenSubmissionMutation = { reopenSubmission: { status: string } }

export type PublicOrganizationsQueryVariables = Exact<{
  search?: string | null | undefined
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type PublicOrganizationsQuery = {
  publicOrganizations: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        name: string
        slug: string
        description: string | null
        logoUrl: string | null
        status: OrgStatus
        visibility: OrgVisibility
        createdAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type PublicOrganizationQueryVariables = Exact<{
  id?: string | number | null | undefined
  slug?: string | null | undefined
}>

export type PublicOrganizationQuery = {
  publicOrganization: {
    id: string
    name: string
    slug: string
    description: string | null
    logoUrl: string | null
    status: OrgStatus
    visibility: OrgVisibility
    createdAt: string
  } | null
}

export type OrganizationQueryVariables = Exact<{
  id: string | number
}>

export type OrganizationQuery = {
  organization: {
    id: string
    name: string
    slug: string
    description: string | null
    logoUrl: string | null
    status: OrgStatus
    visibility: OrgVisibility
    createdAt: string
  } | null
}

export type PendingOrganizationsQueryVariables = Exact<{
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type PendingOrganizationsQuery = {
  pendingOrganizations: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        name: string
        slug: string
        description: string | null
        logoUrl: string | null
        status: OrgStatus
        visibility: OrgVisibility
        createdAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type OrganizationMembersQueryVariables = Exact<{
  orgId: string | number
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type OrganizationMembersQuery = {
  organizationMembers: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        orgId: string
        userId: string
        role: OrgRole
        status: string
        version: number
        joinedAt: string | null
        leftAt: string | null
        createdAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type RegisterOrganizationMutationVariables = Exact<{
  name: string
  slug?: string | null | undefined
  description?: string | null | undefined
}>

export type RegisterOrganizationMutation = {
  registerOrganization: {
    id: string
    name: string
    slug: string
    description: string | null
    status: OrgStatus
    visibility: OrgVisibility
  }
}

export type ActivateOrganizationMutationVariables = Exact<{
  orgId: string | number
  reason?: string | null | undefined
}>

export type ActivateOrganizationMutation = {
  activateOrganization: { id: string; status: OrgStatus }
}

export type RejectOrganizationMutationVariables = Exact<{
  orgId: string | number
  reason?: string | null | undefined
}>

export type RejectOrganizationMutation = {
  rejectOrganization: { id: string; status: OrgStatus }
}

export type SuspendOrganizationMutationVariables = Exact<{
  orgId: string | number
  reason?: string | null | undefined
}>

export type SuspendOrganizationMutation = {
  suspendOrganization: { id: string; status: OrgStatus }
}

export type UpdateOrganizationMutationVariables = Exact<{
  orgId: string | number
  name?: string | null | undefined
  description?: string | null | undefined
  logoUrl?: string | null | undefined
  visibility?: OrgVisibility | null | undefined
}>

export type UpdateOrganizationMutation = {
  updateOrganization: {
    id: string
    name: string
    slug: string
    description: string | null
    logoUrl: string | null
    visibility: OrgVisibility
    status: OrgStatus
  }
}

export type ChangeMemberRoleMutationVariables = Exact<{
  orgId: string | number
  userId: string | number
  role: OrgRole
}>

export type ChangeMemberRoleMutation = {
  changeMemberRole: { id: string; role: OrgRole; userId: string }
}

export type RemoveMemberMutationVariables = Exact<{
  orgId: string | number
  userId: string | number
}>

export type RemoveMemberMutation = { removeMember: boolean }

export type LeaveOrganizationMutationVariables = Exact<{
  orgId: string | number
}>

export type LeaveOrganizationMutation = { leaveOrganization: boolean }

export type MyChallengeRegistrationsQueryVariables = Exact<{
  [key: string]: never
}>

export type MyChallengeRegistrationsQuery = {
  myChallengeRegistrations: Array<{
    id: string
    orgId: string
    challengeId: string
    userId: string
    status: RegistrationStatus
    registrationAnswers: unknown
    termsVersion: string | null
    termsId: string | null
    formVersionId: string | null
    submittedAt: string | null
    decidedAt: string | null
    createdAt: string
  }>
}

export type ChallengeRegistrationsQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  status?: RegistrationStatus | null | undefined
}>

export type ChallengeRegistrationsQuery = {
  challengeRegistrations: Array<{
    id: string
    orgId: string
    challengeId: string
    userId: string
    status: RegistrationStatus
    registrationAnswers: unknown
    termsVersion: string | null
    termsId: string | null
    formVersionId: string | null
    submittedAt: string | null
    decidedAt: string | null
    createdAt: string
  }>
}

export type ChallengeParticipantsQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type ChallengeParticipantsQuery = {
  challengeParticipants: Array<{
    id: string
    orgId: string
    challengeId: string
    userId: string
    registrationId: string
    status: ParticipantStatus
    joinedAt: string
  }>
}

export type ChallengeRoundsQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type ChallengeRoundsQuery = {
  challengeRounds: Array<{
    id: string
    orgId: string
    challengeId: string
    sequence: number
    name: string
    submissionOpensAt: string | null
    submissionClosesAt: string | null
    judgingOpensAt: string | null
    judgingClosesAt: string | null
    plannedResultsAt: string | null
    version: number
  }>
}

export type ChallengeOperationalPhaseQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type ChallengeOperationalPhaseQuery = {
  challengeOperationalPhase: string
}

export type ChallengeRegistrationConfigurationQueryVariables = Exact<{
  challengeId: string | number
}>

export type ChallengeRegistrationConfigurationQuery = {
  challengeRegistrationConfiguration: {
    challengeId: string
    form: {
      id: string
      versionNumber: number
      status: string
      eligibilityNotice: string | null
      activatedAt: string
      fields: Array<{
        key: string
        label: string
        type: RegistrationFieldType
        required: boolean
        options: Array<string>
        maximumLength: number | null
      }>
    }
    terms: {
      id: string
      versionNumber: number
      status: string
      title: string
      content: string
      activatedAt: string
    }
  }
}

export type ChallengePublishReadinessQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type ChallengePublishReadinessQuery = {
  challengePublishReadiness: {
    ready: boolean
    issues: Array<{ code: string; message: string; field: string | null }>
  }
}

export type RegisterForChallengeMutationVariables = Exact<{
  challengeId: string | number
  termsId: string | number
  formVersionId: string | number
  answers?: unknown
}>

export type RegisterForChallengeMutation = {
  registerForChallenge: {
    registrationId: string
    status: RegistrationStatus
    participantId: string | null
  }
}

export type ConfigureChallengeRegistrationMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  fields: Array<RegistrationFieldInput> | RegistrationFieldInput
  eligibilityNotice?: string | null | undefined
  termsTitle: string
  termsContent: string
}>

export type ConfigureChallengeRegistrationMutation = {
  configureChallengeRegistration: {
    challengeId: string
    form: {
      id: string
      versionNumber: number
      status: string
      eligibilityNotice: string | null
      activatedAt: string
      fields: Array<{
        key: string
        label: string
        type: RegistrationFieldType
        required: boolean
        options: Array<string>
        maximumLength: number | null
      }>
    }
    terms: {
      id: string
      versionNumber: number
      status: string
      title: string
      content: string
      activatedAt: string
    }
  }
}

export type CreateChallengeRoundMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  expectedChallengeVersion: number
  reason: string
  round: ChallengeRoundScheduleInput
}>

export type CreateChallengeRoundMutation = {
  createChallengeRound: {
    id: string
    orgId: string
    challengeId: string
    sequence: number
    name: string
    submissionOpensAt: string | null
    submissionClosesAt: string | null
    judgingOpensAt: string | null
    judgingClosesAt: string | null
    plannedResultsAt: string | null
    version: number
  }
}

export type UpdateChallengeRoundMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  roundId: string | number
  expectedChallengeVersion: number
  expectedRoundVersion: number
  reason: string
  round: ChallengeRoundScheduleInput
}>

export type UpdateChallengeRoundMutation = {
  updateChallengeRound: {
    id: string
    orgId: string
    challengeId: string
    sequence: number
    name: string
    submissionOpensAt: string | null
    submissionClosesAt: string | null
    judgingOpensAt: string | null
    judgingClosesAt: string | null
    plannedResultsAt: string | null
    version: number
  }
}

export type DeleteChallengeRoundMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  roundId: string | number
  expectedChallengeVersion: number
  expectedRoundVersion: number
  reason: string
}>

export type DeleteChallengeRoundMutation = { deleteChallengeRound: boolean }

export type WithdrawChallengeRegistrationMutationVariables = Exact<{
  challengeId: string | number
}>

export type WithdrawChallengeRegistrationMutation = {
  withdrawChallengeRegistration: boolean
}

export type DecideChallengeRegistrationMutationVariables = Exact<{
  orgId: string | number
  registrationId: string | number
  decision: RegistrationStatus
  reason?: string | null | undefined
}>

export type DecideChallengeRegistrationMutation = {
  decideChallengeRegistration: {
    registrationId: string
    status: RegistrationStatus
    participantId: string | null
  }
}

export type AdminRevokeUserSessionsMutationVariables = Exact<{
  userId: string | number
  reason: string
}>

export type AdminRevokeUserSessionsMutation = {
  adminRevokeUserSessions: boolean
}

export type PseudonymizeUserMutationVariables = Exact<{
  userId: string | number
  reason: string
}>

export type PseudonymizeUserMutation = { pseudonymizeUser: boolean }

export type CloseOrganizationMutationVariables = Exact<{
  orgId: string | number
  reason: string
}>

export type CloseOrganizationMutation = {
  closeOrganization: {
    id: string
    name: string
    slug: string
    status: OrgStatus
    closedAt: string | null
  }
}

export type ChallengeDeadlineChangePreviewQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  newDeadline: string
}>

export type ChallengeDeadlineChangePreviewQuery = {
  challengeDeadlineChangePreview: {
    currentDeadline: string | null
    proposedDeadline: string
    timezone: string
    deltaMinutes: number
    currentPhase: ChallengeOperationalPhase
    affectedParticipantCount: number
    affectedDraftSubmissionCount: number
    finalizedSubmissionCount: number
    scheduleVersion: number
    warnings: Array<string>
  }
}

export type ChallengeTracksQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type ChallengeTracksQuery = {
  challengeTracks: Array<{
    id: string
    orgId: string
    challengeId: string
    name: string
    description: string | null
    createdAt: string
  }>
}

export type ExportJobStatusQueryVariables = Exact<{
  exportId: string | number
}>

export type ExportJobStatusQuery = {
  exportJobStatus: {
    exportId: string
    status: string
    orgId: string | null
    challengeId: string | null
    errorMessage: string | null
    updatedAt: string | null
  } | null
}

export type CreateChallengeTrackMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  name: string
  description?: string | null | undefined
}>

export type CreateChallengeTrackMutation = {
  createChallengeTrack: {
    id: string
    name: string
    description: string | null
    challengeId: string
    createdAt: string
  }
}

export type UpdateChallengeTrackMutationVariables = Exact<{
  orgId: string | number
  trackId: string | number
  name?: string | null | undefined
  description?: string | null | undefined
}>

export type UpdateChallengeTrackMutation = {
  updateChallengeTrack: { id: string; name: string; description: string | null }
}

export type DeleteChallengeTrackMutationVariables = Exact<{
  orgId: string | number
  trackId: string | number
}>

export type DeleteChallengeTrackMutation = { deleteChallengeTrack: boolean }

export type UpdateSubmissionMutationVariables = Exact<{
  orgId: string | number
  submissionId: string | number
  title?: string | null | undefined
  summary?: string | null | undefined
  techStack?: Array<string> | string | null | undefined
  repoUrl?: string | null | undefined
  deckUrl?: string | null | undefined
  demoVideoUrl?: string | null | undefined
  trackId?: string | number | null | undefined
  adminOverride?: boolean | null | undefined
}>

export type UpdateSubmissionMutation = {
  updateSubmission: {
    id: string
    title: string
    summary: string | null
    techStack: Array<string>
    repoUrl: string | null
    deckUrl: string | null
    demoVideoUrl: string | null
    trackId: string | null
    locked: boolean
  }
}

export type UpdateAnnouncementMutationVariables = Exact<{
  orgId: string | number
  announcementId: string | number
  title?: string | null | undefined
  body?: string | null | undefined
}>

export type UpdateAnnouncementMutation = {
  updateAnnouncement: {
    id: string
    title: string
    body: string
    createdAt: string
  }
}

export type DeleteAnnouncementMutationVariables = Exact<{
  orgId: string | number
  announcementId: string | number
}>

export type DeleteAnnouncementMutation = { deleteAnnouncement: boolean }

export type RemoveTeamMemberMutationVariables = Exact<{
  orgId: string | number
  teamId: string | number
  userId: string | number
}>

export type RemoveTeamMemberMutation = { removeTeamMember: boolean }

export type ExportPostEventDataMutationVariables = Exact<{
  orgId: string | number
  challengeId?: string | number | null | undefined
}>

export type ExportPostEventDataMutation = {
  exportPostEventData: {
    exportId: string
    status: string
    orgId: string | null
    challengeId: string | null
    errorMessage: string | null
    updatedAt: string | null
  }
}

export type TeamsForChallengeQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type TeamsForChallengeQuery = {
  teamsForChallenge: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        orgId: string
        challengeId: string
        name: string
        slug: string | null
        description: string | null
        publicVisible: boolean
        maxMembers: number
        leadParticipantId: string
        status: TeamStatus
        rosterLocked: boolean
        version: number
        roundId: string | null
        trackId: string | null
        createdAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type SubmissionsForChallengeQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type SubmissionsForChallengeQuery = {
  submissionsForChallenge: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        orgId: string
        challengeId: string
        teamId: string
        trackId: string | null
        title: string
        summary: string | null
        techStack: Array<string>
        repoUrl: string | null
        deckUrl: string | null
        demoVideoUrl: string | null
        status: string
        version: number
        currentRevisionNumber: number
        locked: boolean
        submittedAt: string | null
        createdAt: string
        track: { id: string; name: string } | null
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type LeaderboardQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type LeaderboardQuery = {
  leaderboard: Array<{ submissionId: string; totalScore: number; rank: number }>
}

export type AnnouncementsQueryVariables = Exact<{
  orgId: string | number
  challengeId?: string | number | null | undefined
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type AnnouncementsQuery = {
  announcements: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        orgId: string
        challengeId: string | null
        authorId: string
        title: string
        body: string
        createdAt: string
        author: {
          id: string
          displayName: string
          avatarUrl: string | null
        } | null
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type MySupportTicketsQueryVariables = Exact<{
  after?: string | null | undefined
  first?: number | null | undefined
}>

export type MySupportTicketsQuery = {
  mySupportTickets: {
    edges: Array<{
      cursor: string
      node: {
        id: string
        type: string
        title: string
        description: string
        status: string
        createdAt: string
      }
    }>
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export type OrgDashboardQueryVariables = Exact<{
  orgId: string | number
}>

export type OrgDashboardQuery = {
  orgDashboard: {
    memberCount: number
    challengeCount: number
    submissionCount: number
    teamCount: number
    engagementScore: number
    computedAt: string | null
    source: string
  }
}

export type TeamInvitationsQueryVariables = Exact<{
  orgId: string | number
  teamId: string | number
}>

export type TeamInvitationsQuery = {
  teamInvitations: Array<{
    id: string
    orgId: string
    teamId: string
    invitedUserId: string | null
    invitedEmail: string | null
    status: string
    expiresAt: string
    acceptedAt: string | null
    revokedAt: string | null
    createdAt: string
  }>
}

export type TeamJoinRequestsQueryVariables = Exact<{
  orgId: string | number
  teamId: string | number
}>

export type TeamJoinRequestsQuery = {
  teamJoinRequests: Array<{
    id: string
    orgId: string
    teamId: string
    participantId: string
    status: string
    message: string | null
    decidedAt: string | null
    decidedByUserId: string | null
    createdAt: string
  }>
}

export type TeamRosterQueryVariables = Exact<{
  orgId: string | number
  teamId: string | number
}>

export type TeamRosterQuery = {
  teamRoster: Array<{
    id: string
    participantId: string
    userId: string
    role: string
    status: string
    version: number
    joinedAt: string | null
  }>
}

export type TeamSubmissionQueryVariables = Exact<{
  orgId: string | number
  teamId: string | number
}>

export type TeamSubmissionQuery = {
  teamSubmission: {
    id: string
    orgId: string
    challengeId: string
    teamId: string
    trackId: string | null
    title: string
    summary: string | null
    techStack: Array<string>
    repoUrl: string | null
    deckUrl: string | null
    demoVideoUrl: string | null
    status: string
    version: number
    currentRevisionNumber: number
    locked: boolean
    submittedAt: string | null
    createdAt: string
  } | null
}

export type CreateTeamMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  name: string
}>

export type CreateTeamMutation = {
  createTeam: {
    team: {
      id: string
      orgId: string
      challengeId: string
      name: string
      slug: string | null
      description: string | null
      publicVisible: boolean
      maxMembers: number
      leadParticipantId: string
      status: TeamStatus
      rosterLocked: boolean
      version: number
      roundId: string | null
      trackId: string | null
      createdAt: string
    }
  }
}

export type TransferTeamLeadMutationVariables = Exact<{
  orgId: string | number
  teamId: string | number
  targetUserId: string | number
}>

export type TransferTeamLeadMutation = { transferTeamLead: boolean }

export type CreateTeamInvitationMutationVariables = Exact<{
  orgId: string | number
  teamId: string | number
  invitedUserId?: string | number | null | undefined
  invitedEmail?: string | null | undefined
  expiresInHours?: number | null | undefined
}>

export type CreateTeamInvitationMutation = {
  createTeamInvitation: {
    inviteToken: string
    invitation: {
      id: string
      orgId: string
      teamId: string
      invitedUserId: string | null
      invitedEmail: string | null
      status: string
      expiresAt: string
      createdAt: string
    }
  }
}

export type RespondToTeamInvitationMutationVariables = Exact<{
  invitationId: string | number
  inviteToken: string
  response: string
}>

export type RespondToTeamInvitationMutation = {
  respondToTeamInvitation: {
    id: string
    orgId: string
    challengeId: string
    name: string
    maxMembers: number
  }
}

export type MyScorecardsQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type MyScorecardsQuery = {
  myScorecards: Array<{
    id: string
    orgId: string
    assignmentId: string
    submissionId: string
    rubricId: string
    judgeUserId: string
    status: string
    overallComment: string | null
    submittedAt: string | null
    reopenedAt: string | null
    version: number
    updatedAt: string
    criterionScores: Array<{
      id: string
      criterionId: string
      score: number
      comment: string | null
      version: number
      updatedAt: string
    }>
  }>
}

export type ChallengeScorecardsQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  submissionId?: string | number | null | undefined
}>

export type ChallengeScorecardsQuery = {
  challengeScorecards: Array<{
    id: string
    orgId: string
    assignmentId: string
    submissionId: string
    rubricId: string
    judgeUserId: string
    status: string
    overallComment: string | null
    submittedAt: string | null
    reopenedAt: string | null
    version: number
    updatedAt: string
    criterionScores: Array<{
      id: string
      criterionId: string
      score: number
      comment: string | null
      version: number
      updatedAt: string
    }>
  }>
}

export type RevokeTeamInvitationMutationVariables = Exact<{
  orgId: string | number
  invitationId: string | number
}>

export type RevokeTeamInvitationMutation = { revokeTeamInvitation: boolean }

export type RequestToJoinTeamMutationVariables = Exact<{
  orgId: string | number
  teamId: string | number
  message?: string | null | undefined
}>

export type RequestToJoinTeamMutation = {
  requestToJoinTeam: {
    alreadyPending: boolean
    request: {
      id: string
      teamId: string
      participantId: string
      status: string
      message: string | null
      createdAt: string
    }
  }
}

export type DecideTeamJoinRequestMutationVariables = Exact<{
  orgId: string | number
  requestId: string | number
  decision: string
}>

export type DecideTeamJoinRequestMutation = {
  decideTeamJoinRequest: {
    id: string
    teamId: string
    participantId: string
    status: string
    decidedAt: string | null
    decidedByUserId: string | null
  }
}

export type WithdrawTeamJoinRequestMutationVariables = Exact<{
  orgId: string | number
  requestId: string | number
}>

export type WithdrawTeamJoinRequestMutation = {
  withdrawTeamJoinRequest: boolean
}

export type LeaveTeamMutationVariables = Exact<{
  orgId: string | number
  teamId: string | number
}>

export type LeaveTeamMutation = { leaveTeam: boolean }

export type SetTeamRosterLockMutationVariables = Exact<{
  orgId: string | number
  teamId: string | number
  locked: boolean
  expectedVersion: number
  reason: string
}>

export type SetTeamRosterLockMutation = {
  setTeamRosterLock: {
    id: string
    orgId: string
    challengeId: string
    name: string
    leadParticipantId: string
    status: TeamStatus
    rosterLocked: boolean
    version: number
  }
}

export type CreateSubmissionMutationVariables = Exact<{
  orgId: string | number
  teamId: string | number
  title: string
  summary?: string | null | undefined
  techStack?: Array<string> | string | null | undefined
  repoUrl?: string | null | undefined
  deckUrl?: string | null | undefined
  demoVideoUrl?: string | null | undefined
  trackId?: string | number | null | undefined
}>

export type CreateSubmissionMutation = {
  createSubmission: {
    id: string
    teamId: string
    trackId: string | null
    title: string
    summary: string | null
    techStack: Array<string>
    repoUrl: string | null
    deckUrl: string | null
    demoVideoUrl: string | null
    locked: boolean
    createdAt: string
  }
}

export type SubmitScoreMutationVariables = Exact<{
  orgId: string | number
  submissionId: string | number
  criterionId: string | number
  value: number
  comment?: string | null | undefined
}>

export type SubmitScoreMutation = { submitScore: boolean }

export type SubmitScorecardMutationVariables = Exact<{
  orgId: string | number
  submissionId: string | number
  overallComment?: string | null | undefined
}>

export type SubmitScorecardMutation = { submitScorecard: boolean }

export type DeclareJudgeConflictMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  submissionId?: string | number | null | undefined
  reason: string
}>

export type DeclareJudgeConflictMutation = { declareJudgeConflict: boolean }

export type ConfirmJudgeNoConflictMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  submissionId?: string | number | null | undefined
}>

export type ConfirmJudgeNoConflictMutation = { confirmJudgeNoConflict: boolean }

export type CreateAnnouncementMutationVariables = Exact<{
  orgId: string | number
  challengeId?: string | number | null | undefined
  title: string
  body: string
}>

export type CreateAnnouncementMutation = {
  createAnnouncement: {
    id: string
    title: string
    body: string
    challengeId: string | null
    createdAt: string
  }
}

export type SubmitSupportTicketMutationVariables = Exact<{
  type: string
  title: string
  description: string
}>

export type SubmitSupportTicketMutation = {
  submitSupportTicket: {
    id: string
    type: string
    title: string
    description: string
    status: string
    createdAt: string
  }
}

export type PublishedResultSnapshotQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type PublishedResultSnapshotQuery = {
  publishedResultSnapshot: {
    id: string
    orgId: string
    challengeId: string
    versionNumber: number
    status: string
    generatedAt: string
    publishedAt: string | null
    publishedByUserId: string | null
    reason: string | null
    entries: Array<{
      id: string
      submissionId: string
      rank: number
      aggregateScore: number
      judgeCount: number
      disqualified: boolean
    }>
  } | null
}

export type ResultSnapshotVersionsQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type ResultSnapshotVersionsQuery = {
  resultSnapshotVersions: Array<{
    id: string
    versionNumber: number
    status: string
    generatedAt: string
    publishedAt: string | null
    reason: string | null
  }>
}

export type ResultSnapshotQueryVariables = Exact<{
  orgId: string | number
  snapshotId: string | number
}>

export type ResultSnapshotQuery = {
  resultSnapshot: {
    id: string
    orgId: string
    challengeId: string
    versionNumber: number
    status: string
    generatedAt: string
    publishedAt: string | null
    publishedByUserId: string | null
    reason: string | null
    entries: Array<{
      id: string
      submissionId: string
      rank: number
      aggregateScore: number
      judgeCount: number
      disqualified: boolean
    }>
  } | null
}

export type PrepareResultsQueryVariables = Exact<{
  orgId: string | number
  challengeId: string | number
}>

export type PrepareResultsQuery = {
  prepareResults: {
    ready: boolean
    policy: unknown
    rubricSnapshot: unknown
    rubricId: string
    roundId: string
    issues: Array<{
      code: string
      message: string
      assignmentId: string | null
      submissionId: string | null
    }>
    entries: Array<{
      submissionId: string
      rank: number
      aggregateScore: number
      judgeCount: number
      disqualified: boolean
      tieBreakData: unknown
    }>
  }
}

export type PublishResultSnapshotMutationVariables = Exact<{
  orgId: string | number
  challengeId: string | number
  reason?: string | null | undefined
}>

export type PublishResultSnapshotMutation = {
  publishResultSnapshot: {
    published: boolean
    snapshotId: string
    versionNumber: number
  }
}

export type ChallengeRealtimeSubscriptionVariables = Exact<{
  challengeId: string | number
}>

export type ChallengeRealtimeSubscription = {
  challengeRealtime: {
    type: string
    sequence: string
    orgId: string | null
    challengeId: string | null
    entityType: string | null
    entityId: string | null
    payload: unknown
    occurredAt: string
  }
}

export const ChallengeFieldsFragmentDoc = {
  kind: "Document",
  definitions: [
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "ChallengeFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "Challenge" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "orgId" } },
          { kind: "Field", name: { kind: "Name", value: "title" } },
          { kind: "Field", name: { kind: "Name", value: "slug" } },
          { kind: "Field", name: { kind: "Name", value: "description" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "administrativeStatus" },
          },
          { kind: "Field", name: { kind: "Name", value: "operationalPhase" } },
          { kind: "Field", name: { kind: "Name", value: "visibility" } },
          { kind: "Field", name: { kind: "Name", value: "timezone" } },
          { kind: "Field", name: { kind: "Name", value: "registrationMode" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationApprovalRequired" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationClosesAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationClosesAt" },
          },
          { kind: "Field", name: { kind: "Name", value: "startsAt" } },
          { kind: "Field", name: { kind: "Name", value: "endsAt" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionDeadline" },
          },
          { kind: "Field", name: { kind: "Name", value: "tags" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "allowMultipleTeams" },
          },
          { kind: "Field", name: { kind: "Name", value: "resultsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "submissionsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "maxTeamSize" } },
          { kind: "Field", name: { kind: "Name", value: "scheduleVersion" } },
          { kind: "Field", name: { kind: "Name", value: "version" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ChallengeFieldsFragment, unknown>
export const JudgingPolicyFieldsFragmentDoc = {
  kind: "Document",
  definitions: [
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "JudgingPolicyFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "JudgingPolicy" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "roundId" } },
          { kind: "Field", name: { kind: "Name", value: "versionNumber" } },
          { kind: "Field", name: { kind: "Name", value: "status" } },
          { kind: "Field", name: { kind: "Name", value: "method" } },
          { kind: "Field", name: { kind: "Name", value: "trimFraction" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "minimumCompletedJudges" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "missingScoreTreatment" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "judgeNormalization" },
          },
          { kind: "Field", name: { kind: "Name", value: "tieBreakSequence" } },
          { kind: "Field", name: { kind: "Name", value: "decimalPlaces" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "disqualificationHandling" },
          },
          { kind: "Field", name: { kind: "Name", value: "finalistCount" } },
          { kind: "Field", name: { kind: "Name", value: "blindJudging" } },
          { kind: "Field", name: { kind: "Name", value: "activatedAt" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<JudgingPolicyFieldsFragment, unknown>
export const ChallengeBySlugDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ChallengeBySlug" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "slug" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challengeBySlug" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "slug" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "slug" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "FragmentSpread",
                  name: { kind: "Name", value: "ChallengeFields" },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "ChallengeFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "Challenge" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "orgId" } },
          { kind: "Field", name: { kind: "Name", value: "title" } },
          { kind: "Field", name: { kind: "Name", value: "slug" } },
          { kind: "Field", name: { kind: "Name", value: "description" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "administrativeStatus" },
          },
          { kind: "Field", name: { kind: "Name", value: "operationalPhase" } },
          { kind: "Field", name: { kind: "Name", value: "visibility" } },
          { kind: "Field", name: { kind: "Name", value: "timezone" } },
          { kind: "Field", name: { kind: "Name", value: "registrationMode" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationApprovalRequired" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationClosesAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationClosesAt" },
          },
          { kind: "Field", name: { kind: "Name", value: "startsAt" } },
          { kind: "Field", name: { kind: "Name", value: "endsAt" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionDeadline" },
          },
          { kind: "Field", name: { kind: "Name", value: "tags" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "allowMultipleTeams" },
          },
          { kind: "Field", name: { kind: "Name", value: "resultsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "submissionsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "maxTeamSize" } },
          { kind: "Field", name: { kind: "Name", value: "scheduleVersion" } },
          { kind: "Field", name: { kind: "Name", value: "version" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChallengeBySlugQuery,
  ChallengeBySlugQueryVariables
>
export const PublicChallengeBySlugDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "PublicChallengeBySlug" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgSlug" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeSlug" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "publicChallengeBySlug" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgSlug" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgSlug" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeSlug" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeSlug" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "FragmentSpread",
                  name: { kind: "Name", value: "ChallengeFields" },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "ChallengeFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "Challenge" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "orgId" } },
          { kind: "Field", name: { kind: "Name", value: "title" } },
          { kind: "Field", name: { kind: "Name", value: "slug" } },
          { kind: "Field", name: { kind: "Name", value: "description" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "administrativeStatus" },
          },
          { kind: "Field", name: { kind: "Name", value: "operationalPhase" } },
          { kind: "Field", name: { kind: "Name", value: "visibility" } },
          { kind: "Field", name: { kind: "Name", value: "timezone" } },
          { kind: "Field", name: { kind: "Name", value: "registrationMode" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationApprovalRequired" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationClosesAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationClosesAt" },
          },
          { kind: "Field", name: { kind: "Name", value: "startsAt" } },
          { kind: "Field", name: { kind: "Name", value: "endsAt" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionDeadline" },
          },
          { kind: "Field", name: { kind: "Name", value: "tags" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "allowMultipleTeams" },
          },
          { kind: "Field", name: { kind: "Name", value: "resultsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "submissionsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "maxTeamSize" } },
          { kind: "Field", name: { kind: "Name", value: "scheduleVersion" } },
          { kind: "Field", name: { kind: "Name", value: "version" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PublicChallengeBySlugQuery,
  PublicChallengeBySlugQueryVariables
>
export const RubricDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "Rubric" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "rubric" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "roundId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "versionNumber" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                { kind: "Field", name: { kind: "Name", value: "activatedAt" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "criteria" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      { kind: "Field", name: { kind: "Name", value: "name" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "description" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "minimumScore" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "maxScore" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "precision" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "required" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "weight" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "sortOrder" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RubricQuery, RubricQueryVariables>
export const JudgeAssignmentsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "JudgeAssignments" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "judgeAssignments" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "userId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionId" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "conflictStatus" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "conflictReason" },
                },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  JudgeAssignmentsQuery,
  JudgeAssignmentsQueryVariables
>
export const MyJudgeAssignmentsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "MyJudgeAssignments" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "myJudgeAssignments" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "userId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionId" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "conflictStatus" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "conflictReason" },
                },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  MyJudgeAssignmentsQuery,
  MyJudgeAssignmentsQueryVariables
>
export const AuditLogDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "AuditLog" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "auditLog" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "orgId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "actorUserId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "action" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "entityType" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "entityId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "diff" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AuditLogQuery, AuditLogQueryVariables>
export const PlatformAuditLogDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "PlatformAuditLog" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "platformAuditLog" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "orgId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "actorUserId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "action" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "entityType" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "entityId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "diff" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PlatformAuditLogQuery,
  PlatformAuditLogQueryVariables
>
export const MatchmakingPostsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "MatchmakingPosts" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "activeOnly" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Boolean" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "matchmakingPosts" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "activeOnly" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "activeOnly" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "orgId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "challengeId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "authorId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "teamId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "kind" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "title" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "body" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "skills" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "openRoles" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "active" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  MatchmakingPostsQuery,
  MatchmakingPostsQueryVariables
>
export const SubmissionAssetsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "SubmissionAssets" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionAssets" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionId" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "sortOrder" } },
                { kind: "Field", name: { kind: "Name", value: "secureUrl" } },
                { kind: "Field", name: { kind: "Name", value: "publicId" } },
                { kind: "Field", name: { kind: "Name", value: "width" } },
                { kind: "Field", name: { kind: "Name", value: "height" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "errorMessage" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SubmissionAssetsQuery,
  SubmissionAssetsQueryVariables
>
export const AllSupportTicketsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "AllSupportTickets" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "allSupportTickets" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "userId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "type" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "title" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "description" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "status" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "internalNotes" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "updatedAt" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  AllSupportTicketsQuery,
  AllSupportTicketsQueryVariables
>
export const DefineRubricDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "DefineRubric" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "roundId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "name" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "criteria" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "ListType",
              type: {
                kind: "NonNullType",
                type: {
                  kind: "NamedType",
                  name: { kind: "Name", value: "RubricCriterionInput" },
                },
              },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "defineRubric" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "roundId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "roundId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "name" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "name" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "criteria" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "criteria" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "versionNumber" },
                },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "criteria" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      { kind: "Field", name: { kind: "Name", value: "name" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "description" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "minimumScore" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "maxScore" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "precision" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "required" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "weight" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "sortOrder" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DefineRubricMutation,
  DefineRubricMutationVariables
>
export const ActivateRubricDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "ActivateRubric" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "rubricId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "activateRubric" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "rubricId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "rubricId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "versionNumber" },
                },
                { kind: "Field", name: { kind: "Name", value: "activatedAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ActivateRubricMutation,
  ActivateRubricMutationVariables
>
export const ReopenScorecardDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "ReopenScorecard" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "scorecardId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "expectedVersion" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "reopenScorecard" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "scorecardId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "scorecardId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "expectedVersion" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "expectedVersion" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ReopenScorecardMutation,
  ReopenScorecardMutationVariables
>
export const AssignJudgeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "AssignJudge" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "judgeUserId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "assignJudge" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "judgeUserId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "judgeUserId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "userId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionId" },
                },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "conflictStatus" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AssignJudgeMutation, AssignJudgeMutationVariables>
export const PostMatchmakingListingDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "PostMatchmakingListing" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "kind" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "MatchmakingKind" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "title" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "body" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "skills" },
          },
          type: {
            kind: "ListType",
            type: {
              kind: "NonNullType",
              type: {
                kind: "NamedType",
                name: { kind: "Name", value: "String" },
              },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "openRoles" },
          },
          type: {
            kind: "ListType",
            type: {
              kind: "NonNullType",
              type: {
                kind: "NamedType",
                name: { kind: "Name", value: "String" },
              },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "postMatchmakingListing" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "kind" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "kind" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "title" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "title" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "body" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "body" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "skills" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "skills" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "openRoles" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "openRoles" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "kind" } },
                { kind: "Field", name: { kind: "Name", value: "title" } },
                { kind: "Field", name: { kind: "Name", value: "body" } },
                { kind: "Field", name: { kind: "Name", value: "skills" } },
                { kind: "Field", name: { kind: "Name", value: "openRoles" } },
                { kind: "Field", name: { kind: "Name", value: "active" } },
                { kind: "Field", name: { kind: "Name", value: "teamId" } },
                { kind: "Field", name: { kind: "Name", value: "authorId" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PostMatchmakingListingMutation,
  PostMatchmakingListingMutationVariables
>
export const WithdrawMatchmakingListingDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "WithdrawMatchmakingListing" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "postId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "withdrawMatchmakingListing" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "postId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "postId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  WithdrawMatchmakingListingMutation,
  WithdrawMatchmakingListingMutationVariables
>
export const RemoveSubmissionImageDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RemoveSubmissionImage" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "assetId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "removeSubmissionImage" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "assetId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "assetId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RemoveSubmissionImageMutation,
  RemoveSubmissionImageMutationVariables
>
export const UpdateSupportTicketStatusDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "UpdateSupportTicketStatus" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "ticketId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "status" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "internalNotes" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "updateSupportTicketStatus" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "ticketId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "ticketId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "status" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "status" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "internalNotes" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "internalNotes" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "internalNotes" },
                },
                { kind: "Field", name: { kind: "Name", value: "updatedAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpdateSupportTicketStatusMutation,
  UpdateSupportTicketStatusMutationVariables
>
export const PublicChallengesDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "PublicChallenges" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "search" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "tag" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "tagsAny" },
          },
          type: {
            kind: "ListType",
            type: {
              kind: "NonNullType",
              type: {
                kind: "NamedType",
                name: { kind: "Name", value: "String" },
              },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "administrativeStatus" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "ChallengeAdministrativeStatus" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "startsAfter" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "DateTime" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "startsBefore" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "DateTime" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "endsAfter" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "DateTime" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "endsBefore" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "DateTime" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "registrationOpenOnly" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Boolean" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionsOpenOnly" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Boolean" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "publicChallenges" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "search" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "search" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "tag" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "tag" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "tagsAny" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "tagsAny" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "administrativeStatus" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "administrativeStatus" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "startsAfter" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "startsAfter" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "startsBefore" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "startsBefore" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "endsAfter" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "endsAfter" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "endsBefore" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "endsBefore" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "registrationOpenOnly" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "registrationOpenOnly" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionsOpenOnly" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionsOpenOnly" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "FragmentSpread",
                              name: { kind: "Name", value: "ChallengeFields" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "ChallengeFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "Challenge" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "orgId" } },
          { kind: "Field", name: { kind: "Name", value: "title" } },
          { kind: "Field", name: { kind: "Name", value: "slug" } },
          { kind: "Field", name: { kind: "Name", value: "description" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "administrativeStatus" },
          },
          { kind: "Field", name: { kind: "Name", value: "operationalPhase" } },
          { kind: "Field", name: { kind: "Name", value: "visibility" } },
          { kind: "Field", name: { kind: "Name", value: "timezone" } },
          { kind: "Field", name: { kind: "Name", value: "registrationMode" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationApprovalRequired" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationClosesAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationClosesAt" },
          },
          { kind: "Field", name: { kind: "Name", value: "startsAt" } },
          { kind: "Field", name: { kind: "Name", value: "endsAt" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionDeadline" },
          },
          { kind: "Field", name: { kind: "Name", value: "tags" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "allowMultipleTeams" },
          },
          { kind: "Field", name: { kind: "Name", value: "resultsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "submissionsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "maxTeamSize" } },
          { kind: "Field", name: { kind: "Name", value: "scheduleVersion" } },
          { kind: "Field", name: { kind: "Name", value: "version" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PublicChallengesQuery,
  PublicChallengesQueryVariables
>
export const ChallengeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "Challenge" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "id" } },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challenge" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "id" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "id" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "FragmentSpread",
                  name: { kind: "Name", value: "ChallengeFields" },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "ChallengeFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "Challenge" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "orgId" } },
          { kind: "Field", name: { kind: "Name", value: "title" } },
          { kind: "Field", name: { kind: "Name", value: "slug" } },
          { kind: "Field", name: { kind: "Name", value: "description" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "administrativeStatus" },
          },
          { kind: "Field", name: { kind: "Name", value: "operationalPhase" } },
          { kind: "Field", name: { kind: "Name", value: "visibility" } },
          { kind: "Field", name: { kind: "Name", value: "timezone" } },
          { kind: "Field", name: { kind: "Name", value: "registrationMode" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationApprovalRequired" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationClosesAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationClosesAt" },
          },
          { kind: "Field", name: { kind: "Name", value: "startsAt" } },
          { kind: "Field", name: { kind: "Name", value: "endsAt" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionDeadline" },
          },
          { kind: "Field", name: { kind: "Name", value: "tags" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "allowMultipleTeams" },
          },
          { kind: "Field", name: { kind: "Name", value: "resultsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "submissionsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "maxTeamSize" } },
          { kind: "Field", name: { kind: "Name", value: "scheduleVersion" } },
          { kind: "Field", name: { kind: "Name", value: "version" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ChallengeQuery, ChallengeQueryVariables>
export const OrgChallengesDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "OrgChallenges" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "orgChallenges" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "FragmentSpread",
                              name: { kind: "Name", value: "ChallengeFields" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "ChallengeFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "Challenge" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "orgId" } },
          { kind: "Field", name: { kind: "Name", value: "title" } },
          { kind: "Field", name: { kind: "Name", value: "slug" } },
          { kind: "Field", name: { kind: "Name", value: "description" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "administrativeStatus" },
          },
          { kind: "Field", name: { kind: "Name", value: "operationalPhase" } },
          { kind: "Field", name: { kind: "Name", value: "visibility" } },
          { kind: "Field", name: { kind: "Name", value: "timezone" } },
          { kind: "Field", name: { kind: "Name", value: "registrationMode" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationApprovalRequired" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationClosesAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationClosesAt" },
          },
          { kind: "Field", name: { kind: "Name", value: "startsAt" } },
          { kind: "Field", name: { kind: "Name", value: "endsAt" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionDeadline" },
          },
          { kind: "Field", name: { kind: "Name", value: "tags" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "allowMultipleTeams" },
          },
          { kind: "Field", name: { kind: "Name", value: "resultsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "submissionsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "maxTeamSize" } },
          { kind: "Field", name: { kind: "Name", value: "scheduleVersion" } },
          { kind: "Field", name: { kind: "Name", value: "version" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<OrgChallengesQuery, OrgChallengesQueryVariables>
export const CreateChallengeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "CreateChallenge" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "title" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "slug" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "description" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "createChallenge" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "title" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "title" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "slug" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "slug" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "description" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "description" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "FragmentSpread",
                  name: { kind: "Name", value: "ChallengeFields" },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "ChallengeFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "Challenge" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "orgId" } },
          { kind: "Field", name: { kind: "Name", value: "title" } },
          { kind: "Field", name: { kind: "Name", value: "slug" } },
          { kind: "Field", name: { kind: "Name", value: "description" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "administrativeStatus" },
          },
          { kind: "Field", name: { kind: "Name", value: "operationalPhase" } },
          { kind: "Field", name: { kind: "Name", value: "visibility" } },
          { kind: "Field", name: { kind: "Name", value: "timezone" } },
          { kind: "Field", name: { kind: "Name", value: "registrationMode" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationApprovalRequired" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationClosesAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationClosesAt" },
          },
          { kind: "Field", name: { kind: "Name", value: "startsAt" } },
          { kind: "Field", name: { kind: "Name", value: "endsAt" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionDeadline" },
          },
          { kind: "Field", name: { kind: "Name", value: "tags" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "allowMultipleTeams" },
          },
          { kind: "Field", name: { kind: "Name", value: "resultsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "submissionsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "maxTeamSize" } },
          { kind: "Field", name: { kind: "Name", value: "scheduleVersion" } },
          { kind: "Field", name: { kind: "Name", value: "version" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CreateChallengeMutation,
  CreateChallengeMutationVariables
>
export const UpdateChallengeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "UpdateChallenge" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "title" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "description" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "visibility" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "ChallengeVisibility" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "timezone" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "registrationMode" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "ChallengeRegistrationMode" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "registrationApprovalRequired" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Boolean" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "registrationOpensAt" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "DateTime" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "registrationClosesAt" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "DateTime" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamFormationOpensAt" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "DateTime" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamFormationClosesAt" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "DateTime" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "startsAt" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "DateTime" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "endsAt" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "DateTime" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionDeadline" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "DateTime" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "tags" } },
          type: {
            kind: "ListType",
            type: {
              kind: "NonNullType",
              type: {
                kind: "NamedType",
                name: { kind: "Name", value: "String" },
              },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "allowMultipleTeams" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Boolean" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "resultsPublic" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Boolean" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionsPublic" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Boolean" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "maxTeamSize" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "updateChallenge" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "title" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "title" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "description" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "description" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "visibility" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "visibility" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "timezone" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "timezone" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "registrationMode" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "registrationMode" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "registrationApprovalRequired" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "registrationApprovalRequired" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "registrationOpensAt" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "registrationOpensAt" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "registrationClosesAt" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "registrationClosesAt" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamFormationOpensAt" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamFormationOpensAt" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamFormationClosesAt" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamFormationClosesAt" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "startsAt" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "startsAt" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "endsAt" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "endsAt" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionDeadline" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionDeadline" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "tags" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "tags" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "allowMultipleTeams" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "allowMultipleTeams" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "resultsPublic" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "resultsPublic" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionsPublic" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionsPublic" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "maxTeamSize" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "maxTeamSize" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "FragmentSpread",
                  name: { kind: "Name", value: "ChallengeFields" },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "ChallengeFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "Challenge" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "orgId" } },
          { kind: "Field", name: { kind: "Name", value: "title" } },
          { kind: "Field", name: { kind: "Name", value: "slug" } },
          { kind: "Field", name: { kind: "Name", value: "description" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "administrativeStatus" },
          },
          { kind: "Field", name: { kind: "Name", value: "operationalPhase" } },
          { kind: "Field", name: { kind: "Name", value: "visibility" } },
          { kind: "Field", name: { kind: "Name", value: "timezone" } },
          { kind: "Field", name: { kind: "Name", value: "registrationMode" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationApprovalRequired" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationClosesAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationClosesAt" },
          },
          { kind: "Field", name: { kind: "Name", value: "startsAt" } },
          { kind: "Field", name: { kind: "Name", value: "endsAt" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionDeadline" },
          },
          { kind: "Field", name: { kind: "Name", value: "tags" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "allowMultipleTeams" },
          },
          { kind: "Field", name: { kind: "Name", value: "resultsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "submissionsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "maxTeamSize" } },
          { kind: "Field", name: { kind: "Name", value: "scheduleVersion" } },
          { kind: "Field", name: { kind: "Name", value: "version" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpdateChallengeMutation,
  UpdateChallengeMutationVariables
>
export const PublishChallengeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "PublishChallenge" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "publishChallenge" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "FragmentSpread",
                  name: { kind: "Name", value: "ChallengeFields" },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "ChallengeFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "Challenge" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "orgId" } },
          { kind: "Field", name: { kind: "Name", value: "title" } },
          { kind: "Field", name: { kind: "Name", value: "slug" } },
          { kind: "Field", name: { kind: "Name", value: "description" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "administrativeStatus" },
          },
          { kind: "Field", name: { kind: "Name", value: "operationalPhase" } },
          { kind: "Field", name: { kind: "Name", value: "visibility" } },
          { kind: "Field", name: { kind: "Name", value: "timezone" } },
          { kind: "Field", name: { kind: "Name", value: "registrationMode" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationApprovalRequired" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationClosesAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationClosesAt" },
          },
          { kind: "Field", name: { kind: "Name", value: "startsAt" } },
          { kind: "Field", name: { kind: "Name", value: "endsAt" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionDeadline" },
          },
          { kind: "Field", name: { kind: "Name", value: "tags" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "allowMultipleTeams" },
          },
          { kind: "Field", name: { kind: "Name", value: "resultsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "submissionsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "maxTeamSize" } },
          { kind: "Field", name: { kind: "Name", value: "scheduleVersion" } },
          { kind: "Field", name: { kind: "Name", value: "version" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PublishChallengeMutation,
  PublishChallengeMutationVariables
>
export const PushChallengeDeadlineDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "PushChallengeDeadline" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "newDeadline" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "DateTime" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "expectedVersion" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "pushChallengeDeadline" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "newDeadline" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "newDeadline" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "expectedVersion" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "expectedVersion" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "FragmentSpread",
                  name: { kind: "Name", value: "ChallengeFields" },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "ChallengeFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "Challenge" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "orgId" } },
          { kind: "Field", name: { kind: "Name", value: "title" } },
          { kind: "Field", name: { kind: "Name", value: "slug" } },
          { kind: "Field", name: { kind: "Name", value: "description" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "administrativeStatus" },
          },
          { kind: "Field", name: { kind: "Name", value: "operationalPhase" } },
          { kind: "Field", name: { kind: "Name", value: "visibility" } },
          { kind: "Field", name: { kind: "Name", value: "timezone" } },
          { kind: "Field", name: { kind: "Name", value: "registrationMode" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationApprovalRequired" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationClosesAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationClosesAt" },
          },
          { kind: "Field", name: { kind: "Name", value: "startsAt" } },
          { kind: "Field", name: { kind: "Name", value: "endsAt" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionDeadline" },
          },
          { kind: "Field", name: { kind: "Name", value: "tags" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "allowMultipleTeams" },
          },
          { kind: "Field", name: { kind: "Name", value: "resultsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "submissionsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "maxTeamSize" } },
          { kind: "Field", name: { kind: "Name", value: "scheduleVersion" } },
          { kind: "Field", name: { kind: "Name", value: "version" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PushChallengeDeadlineMutation,
  PushChallengeDeadlineMutationVariables
>
export const ArchiveChallengeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "ArchiveChallenge" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "archiveChallenge" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "FragmentSpread",
                  name: { kind: "Name", value: "ChallengeFields" },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "ChallengeFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "Challenge" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "orgId" } },
          { kind: "Field", name: { kind: "Name", value: "title" } },
          { kind: "Field", name: { kind: "Name", value: "slug" } },
          { kind: "Field", name: { kind: "Name", value: "description" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "administrativeStatus" },
          },
          { kind: "Field", name: { kind: "Name", value: "operationalPhase" } },
          { kind: "Field", name: { kind: "Name", value: "visibility" } },
          { kind: "Field", name: { kind: "Name", value: "timezone" } },
          { kind: "Field", name: { kind: "Name", value: "registrationMode" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationApprovalRequired" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "registrationClosesAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationOpensAt" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "teamFormationClosesAt" },
          },
          { kind: "Field", name: { kind: "Name", value: "startsAt" } },
          { kind: "Field", name: { kind: "Name", value: "endsAt" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionDeadline" },
          },
          { kind: "Field", name: { kind: "Name", value: "tags" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "allowMultipleTeams" },
          },
          { kind: "Field", name: { kind: "Name", value: "resultsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "submissionsPublic" } },
          { kind: "Field", name: { kind: "Name", value: "maxTeamSize" } },
          { kind: "Field", name: { kind: "Name", value: "scheduleVersion" } },
          { kind: "Field", name: { kind: "Name", value: "version" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ArchiveChallengeMutation,
  ArchiveChallengeMutationVariables
>
export const MyNotificationsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "MyNotifications" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "unreadOnly" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Boolean" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "category" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "NotificationCategory" },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "myNotifications" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "unreadOnly" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "unreadOnly" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "category" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "category" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "orgId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "challengeId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "category" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "title" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "body" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "linkPath" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "readAt" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
                { kind: "Field", name: { kind: "Name", value: "unreadCount" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  MyNotificationsQuery,
  MyNotificationsQueryVariables
>
export const UnreadNotificationCountDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "UnreadNotificationCount" },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "unreadNotificationCount" },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UnreadNotificationCountQuery,
  UnreadNotificationCountQueryVariables
>
export const MarkNotificationReadDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "MarkNotificationRead" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "notificationId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "markNotificationRead" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "notificationId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "notificationId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "unreadCount" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  MarkNotificationReadMutation,
  MarkNotificationReadMutationVariables
>
export const MarkAllNotificationsReadDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "MarkAllNotificationsRead" },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "markAllNotificationsRead" },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  MarkAllNotificationsReadMutation,
  MarkAllNotificationsReadMutationVariables
>
export const SavedChallengesDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "SavedChallenges" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "savedChallenges" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "challenge" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      { kind: "Field", name: { kind: "Name", value: "orgId" } },
                      { kind: "Field", name: { kind: "Name", value: "title" } },
                      { kind: "Field", name: { kind: "Name", value: "slug" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "description" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "operationalPhase" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "administrativeStatus" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "submissionDeadline" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "timezone" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SavedChallengesQuery,
  SavedChallengesQueryVariables
>
export const SaveChallengeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "SaveChallenge" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "saveChallenge" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SaveChallengeMutation,
  SaveChallengeMutationVariables
>
export const UnsaveChallengeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "UnsaveChallenge" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "unsaveChallenge" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UnsaveChallengeMutation,
  UnsaveChallengeMutationVariables
>
export const ChallengePrizesDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ChallengePrizes" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challengePrizes" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "trackId" } },
                { kind: "Field", name: { kind: "Name", value: "rank" } },
                { kind: "Field", name: { kind: "Name", value: "title" } },
                { kind: "Field", name: { kind: "Name", value: "description" } },
                { kind: "Field", name: { kind: "Name", value: "valueLabel" } },
                { kind: "Field", name: { kind: "Name", value: "position" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChallengePrizesQuery,
  ChallengePrizesQueryVariables
>
export const ChallengeFaqsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ChallengeFaqs" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challengeFaqs" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "question" } },
                { kind: "Field", name: { kind: "Name", value: "answer" } },
                { kind: "Field", name: { kind: "Name", value: "position" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ChallengeFaqsQuery, ChallengeFaqsQueryVariables>
export const UpsertChallengePrizeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "UpsertChallengePrize" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "prizeId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "trackId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "rank" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "title" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "description" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "valueLabel" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "position" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "upsertChallengePrize" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "prizeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "prizeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "trackId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "trackId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "rank" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "rank" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "title" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "title" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "description" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "description" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "valueLabel" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "valueLabel" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "position" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "position" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "trackId" } },
                { kind: "Field", name: { kind: "Name", value: "rank" } },
                { kind: "Field", name: { kind: "Name", value: "title" } },
                { kind: "Field", name: { kind: "Name", value: "description" } },
                { kind: "Field", name: { kind: "Name", value: "valueLabel" } },
                { kind: "Field", name: { kind: "Name", value: "position" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpsertChallengePrizeMutation,
  UpsertChallengePrizeMutationVariables
>
export const DeleteChallengePrizeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "DeleteChallengePrize" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "prizeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "deleteChallengePrize" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "prizeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "prizeId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DeleteChallengePrizeMutation,
  DeleteChallengePrizeMutationVariables
>
export const UpsertChallengeFaqDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "UpsertChallengeFaq" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "faqId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "question" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "answer" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "position" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "upsertChallengeFaq" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "faqId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "faqId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "question" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "question" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "answer" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "answer" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "position" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "position" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "question" } },
                { kind: "Field", name: { kind: "Name", value: "answer" } },
                { kind: "Field", name: { kind: "Name", value: "position" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpsertChallengeFaqMutation,
  UpsertChallengeFaqMutationVariables
>
export const DeleteChallengeFaqDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "DeleteChallengeFaq" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "faqId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "deleteChallengeFaq" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "faqId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "faqId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DeleteChallengeFaqMutation,
  DeleteChallengeFaqMutationVariables
>
export const MeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "Me" },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "me" },
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "email" } },
                { kind: "Field", name: { kind: "Name", value: "displayName" } },
                { kind: "Field", name: { kind: "Name", value: "bio" } },
                { kind: "Field", name: { kind: "Name", value: "skills" } },
                { kind: "Field", name: { kind: "Name", value: "avatarUrl" } },
                { kind: "Field", name: { kind: "Name", value: "linkedInUrl" } },
                { kind: "Field", name: { kind: "Name", value: "githubUrl" } },
                { kind: "Field", name: { kind: "Name", value: "twitterUrl" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "emailVerified" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "isSuperadmin" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pendingEmailHint" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "accountDeletion" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "pending" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "requestedAt" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "scheduledFor" },
                      },
                    ],
                  },
                },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MeQuery, MeQueryVariables>
export const MyMembershipsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "MyMemberships" },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "myMemberships" },
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "userId" } },
                { kind: "Field", name: { kind: "Name", value: "role" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "version" } },
                { kind: "Field", name: { kind: "Name", value: "joinedAt" } },
                { kind: "Field", name: { kind: "Name", value: "leftAt" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyMembershipsQuery, MyMembershipsQueryVariables>
export const PublicUserDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "PublicUser" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "id" } },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "publicUser" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "id" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "id" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "displayName" } },
                { kind: "Field", name: { kind: "Name", value: "bio" } },
                { kind: "Field", name: { kind: "Name", value: "skills" } },
                { kind: "Field", name: { kind: "Name", value: "avatarUrl" } },
                { kind: "Field", name: { kind: "Name", value: "githubUrl" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<PublicUserQuery, PublicUserQueryVariables>
export const RegisterDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "Register" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "email" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "password" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "displayName" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "captchaToken" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "register" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "email" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "email" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "password" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "password" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "displayName" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "displayName" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "captchaToken" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "captchaToken" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "user" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      { kind: "Field", name: { kind: "Name", value: "email" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "displayName" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "emailVerified" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "isSuperadmin" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<RegisterMutation, RegisterMutationVariables>
export const LoginDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "Login" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "email" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "password" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "captchaToken" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "login" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "email" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "email" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "password" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "password" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "captchaToken" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "captchaToken" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "user" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      { kind: "Field", name: { kind: "Name", value: "email" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "displayName" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "emailVerified" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "isSuperadmin" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<LoginMutation, LoginMutationVariables>
export const LogoutDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "Logout" },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "logout" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<LogoutMutation, LogoutMutationVariables>
export const LogoutAllDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "LogoutAll" },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "logoutAll" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<LogoutAllMutation, LogoutAllMutationVariables>
export const UpdateProfileDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "UpdateProfile" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "displayName" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "bio" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "skills" },
          },
          type: {
            kind: "ListType",
            type: {
              kind: "NonNullType",
              type: {
                kind: "NamedType",
                name: { kind: "Name", value: "String" },
              },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "linkedInUrl" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "githubUrl" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "twitterUrl" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "updateProfile" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "displayName" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "displayName" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "bio" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "bio" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "skills" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "skills" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "linkedInUrl" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "linkedInUrl" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "githubUrl" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "githubUrl" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "twitterUrl" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "twitterUrl" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "displayName" } },
                { kind: "Field", name: { kind: "Name", value: "bio" } },
                { kind: "Field", name: { kind: "Name", value: "skills" } },
                { kind: "Field", name: { kind: "Name", value: "avatarUrl" } },
                { kind: "Field", name: { kind: "Name", value: "linkedInUrl" } },
                { kind: "Field", name: { kind: "Name", value: "githubUrl" } },
                { kind: "Field", name: { kind: "Name", value: "twitterUrl" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "emailVerified" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpdateProfileMutation,
  UpdateProfileMutationVariables
>
export const RequestEmailVerificationCodeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RequestEmailVerificationCode" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "email" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "requestEmailVerificationCode" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "email" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "email" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "ok" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "retryAfterSeconds" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "nextRequestAt" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RequestEmailVerificationCodeMutation,
  RequestEmailVerificationCodeMutationVariables
>
export const VerifyEmailCodeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "VerifyEmailCode" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "code" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "verifyEmailCode" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "code" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "code" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  VerifyEmailCodeMutation,
  VerifyEmailCodeMutationVariables
>
export const RequestPasswordResetCodeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RequestPasswordResetCode" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "email" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "requestPasswordResetCode" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "email" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "email" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "ok" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "retryAfterSeconds" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "nextRequestAt" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RequestPasswordResetCodeMutation,
  RequestPasswordResetCodeMutationVariables
>
export const SetLastUsedOrganizationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "SetLastUsedOrganization" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "setLastUsedOrganization" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SetLastUsedOrganizationMutation,
  SetLastUsedOrganizationMutationVariables
>
export const InitiateOAuthDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "InitiateOAuth" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "provider" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "OAuthProvider" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "initiateOAuth" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "provider" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "provider" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "authorizationUrl" },
                },
                { kind: "Field", name: { kind: "Name", value: "state" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  InitiateOAuthMutation,
  InitiateOAuthMutationVariables
>
export const MySessionsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "MySessions" },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "mySessions" },
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "reference" } },
                { kind: "Field", name: { kind: "Name", value: "current" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
                { kind: "Field", name: { kind: "Name", value: "lastSeenAt" } },
                { kind: "Field", name: { kind: "Name", value: "expiresAt" } },
                { kind: "Field", name: { kind: "Name", value: "clientLabel" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "networkLabel" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MySessionsQuery, MySessionsQueryVariables>
export const MyLoginMethodsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "MyLoginMethods" },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "myLoginMethods" },
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "hasPassword" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "providers" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "provider" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "linkedAt" },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "canUnlinkProvider" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyLoginMethodsQuery, MyLoginMethodsQueryVariables>
export const ChangePasswordDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "ChangePassword" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "currentPassword" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "newPassword" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "changePassword" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "currentPassword" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "currentPassword" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "newPassword" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "newPassword" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChangePasswordMutation,
  ChangePasswordMutationVariables
>
export const RevokeSessionDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RevokeSession" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reference" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "revokeSession" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "reference" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reference" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RevokeSessionMutation,
  RevokeSessionMutationVariables
>
export const RequestEmailChangeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RequestEmailChange" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "newEmail" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "currentPassword" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "requestEmailChange" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "newEmail" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "newEmail" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "currentPassword" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "currentPassword" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "ok" } },
                { kind: "Field", name: { kind: "Name", value: "expiresAt" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pendingEmailHint" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RequestEmailChangeMutation,
  RequestEmailChangeMutationVariables
>
export const ConfirmEmailChangeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "ConfirmEmailChange" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "code" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "confirmEmailChange" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "code" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "code" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "email" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "emailVerified" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pendingEmailHint" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ConfirmEmailChangeMutation,
  ConfirmEmailChangeMutationVariables
>
export const LinkOAuthProviderDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "LinkOAuthProvider" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "provider" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "OAuthProvider" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "currentPassword" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "linkOAuthProvider" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "provider" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "provider" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "currentPassword" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "currentPassword" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "authorizationUrl" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  LinkOAuthProviderMutation,
  LinkOAuthProviderMutationVariables
>
export const UnlinkOAuthProviderDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "UnlinkOAuthProvider" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "provider" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "OAuthProvider" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "currentPassword" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "unlinkOAuthProvider" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "provider" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "provider" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "currentPassword" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "currentPassword" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "hasPassword" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "providers" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "provider" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "linkedAt" },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "canUnlinkProvider" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UnlinkOAuthProviderMutation,
  UnlinkOAuthProviderMutationVariables
>
export const RequestAccountDeletionDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RequestAccountDeletion" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "currentPassword" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "requestAccountDeletion" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "currentPassword" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "currentPassword" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "pending" } },
                { kind: "Field", name: { kind: "Name", value: "requestedAt" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "scheduledFor" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RequestAccountDeletionMutation,
  RequestAccountDeletionMutationVariables
>
export const CancelAccountDeletionDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "CancelAccountDeletion" },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "cancelAccountDeletion" },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CancelAccountDeletionMutation,
  CancelAccountDeletionMutationVariables
>
export const InvitationCodesDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "InvitationCodes" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "invitationCodes" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "orgId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "codePrefix" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "role" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "maxUses" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "usesCount" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "expiresAt" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  InvitationCodesQuery,
  InvitationCodesQueryVariables
>
export const PendingDirectInvitationsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "PendingDirectInvitations" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "pendingDirectInvitations" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "orgId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "email" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "role" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "expiresAt" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PendingDirectInvitationsQuery,
  PendingDirectInvitationsQueryVariables
>
export const CheckInvitationCodeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "CheckInvitationCode" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "code" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "checkInvitationCode" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "code" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "code" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "valid" } },
                { kind: "Field", name: { kind: "Name", value: "orgName" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CheckInvitationCodeQuery,
  CheckInvitationCodeQueryVariables
>
export const CreateInvitationCodeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "CreateInvitationCode" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "maxUses" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "expiresAt" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "DateTime" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "role" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "OrgRole" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "createInvitationCode" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "maxUses" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "maxUses" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "expiresAt" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "expiresAt" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "role" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "role" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "code" } },
                { kind: "Field", name: { kind: "Name", value: "codePrefix" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CreateInvitationCodeMutation,
  CreateInvitationCodeMutationVariables
>
export const RevokeInvitationCodeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RevokeInvitationCode" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "codeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "revokeInvitationCode" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "codeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "codeId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RevokeInvitationCodeMutation,
  RevokeInvitationCodeMutationVariables
>
export const RedeemInvitationCodeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RedeemInvitationCode" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "code" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "redeemInvitationCode" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "code" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "code" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "membershipId" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "alreadyMember" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RedeemInvitationCodeMutation,
  RedeemInvitationCodeMutationVariables
>
export const SendDirectInvitationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "SendDirectInvitation" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "email" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "role" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "OrgRole" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "sendDirectInvitation" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "email" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "email" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "role" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "role" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "email" } },
                { kind: "Field", name: { kind: "Name", value: "role" } },
                { kind: "Field", name: { kind: "Name", value: "expiresAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SendDirectInvitationMutation,
  SendDirectInvitationMutationVariables
>
export const AcceptDirectInvitationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "AcceptDirectInvitation" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "token" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "acceptDirectInvitation" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "token" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "token" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "membershipId" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "alreadyMember" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  AcceptDirectInvitationMutation,
  AcceptDirectInvitationMutationVariables
>
export const RevokeDirectInvitationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RevokeDirectInvitation" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "invitationId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "revokeDirectInvitation" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "invitationId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "invitationId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RevokeDirectInvitationMutation,
  RevokeDirectInvitationMutationVariables
>
export const JudgingPolicyDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "JudgingPolicy" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "roundId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "judgingPolicy" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "roundId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "roundId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "active" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "FragmentSpread",
                        name: { kind: "Name", value: "JudgingPolicyFields" },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "draft" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "FragmentSpread",
                        name: { kind: "Name", value: "JudgingPolicyFields" },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "effective" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "FragmentSpread",
                        name: { kind: "Name", value: "JudgingPolicyFields" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "JudgingPolicyFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "JudgingPolicy" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "roundId" } },
          { kind: "Field", name: { kind: "Name", value: "versionNumber" } },
          { kind: "Field", name: { kind: "Name", value: "status" } },
          { kind: "Field", name: { kind: "Name", value: "method" } },
          { kind: "Field", name: { kind: "Name", value: "trimFraction" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "minimumCompletedJudges" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "missingScoreTreatment" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "judgeNormalization" },
          },
          { kind: "Field", name: { kind: "Name", value: "tieBreakSequence" } },
          { kind: "Field", name: { kind: "Name", value: "decimalPlaces" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "disqualificationHandling" },
          },
          { kind: "Field", name: { kind: "Name", value: "finalistCount" } },
          { kind: "Field", name: { kind: "Name", value: "blindJudging" } },
          { kind: "Field", name: { kind: "Name", value: "activatedAt" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<JudgingPolicyQuery, JudgingPolicyQueryVariables>
export const DefineJudgingPolicyDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "DefineJudgingPolicy" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "roundId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "method" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "JudgingMethod" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "trimFraction" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Float" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "minimumCompletedJudges" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "missingScoreTreatment" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "MissingScoreTreatment" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "judgeNormalization" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "JudgeNormalization" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "tieBreakSequence" },
          },
          type: {
            kind: "ListType",
            type: {
              kind: "NonNullType",
              type: {
                kind: "NamedType",
                name: { kind: "Name", value: "TieBreakRule" },
              },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "decimalPlaces" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "disqualificationHandling" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "DisqualificationHandling" },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "finalistCount" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "blindJudging" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Boolean" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "defineJudgingPolicy" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "roundId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "roundId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "method" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "method" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "trimFraction" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "trimFraction" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "minimumCompletedJudges" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "minimumCompletedJudges" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "missingScoreTreatment" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "missingScoreTreatment" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "judgeNormalization" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "judgeNormalization" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "tieBreakSequence" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "tieBreakSequence" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "decimalPlaces" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "decimalPlaces" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "disqualificationHandling" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "disqualificationHandling" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "finalistCount" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "finalistCount" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "blindJudging" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "blindJudging" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "FragmentSpread",
                  name: { kind: "Name", value: "JudgingPolicyFields" },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "JudgingPolicyFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "JudgingPolicy" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "roundId" } },
          { kind: "Field", name: { kind: "Name", value: "versionNumber" } },
          { kind: "Field", name: { kind: "Name", value: "status" } },
          { kind: "Field", name: { kind: "Name", value: "method" } },
          { kind: "Field", name: { kind: "Name", value: "trimFraction" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "minimumCompletedJudges" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "missingScoreTreatment" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "judgeNormalization" },
          },
          { kind: "Field", name: { kind: "Name", value: "tieBreakSequence" } },
          { kind: "Field", name: { kind: "Name", value: "decimalPlaces" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "disqualificationHandling" },
          },
          { kind: "Field", name: { kind: "Name", value: "finalistCount" } },
          { kind: "Field", name: { kind: "Name", value: "blindJudging" } },
          { kind: "Field", name: { kind: "Name", value: "activatedAt" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DefineJudgingPolicyMutation,
  DefineJudgingPolicyMutationVariables
>
export const ActivateJudgingPolicyDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "ActivateJudgingPolicy" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "policyId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "activateJudgingPolicy" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "policyId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "policyId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "FragmentSpread",
                  name: { kind: "Name", value: "JudgingPolicyFields" },
                },
              ],
            },
          },
        ],
      },
    },
    {
      kind: "FragmentDefinition",
      name: { kind: "Name", value: "JudgingPolicyFields" },
      typeCondition: {
        kind: "NamedType",
        name: { kind: "Name", value: "JudgingPolicy" },
      },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          { kind: "Field", name: { kind: "Name", value: "id" } },
          { kind: "Field", name: { kind: "Name", value: "roundId" } },
          { kind: "Field", name: { kind: "Name", value: "versionNumber" } },
          { kind: "Field", name: { kind: "Name", value: "status" } },
          { kind: "Field", name: { kind: "Name", value: "method" } },
          { kind: "Field", name: { kind: "Name", value: "trimFraction" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "minimumCompletedJudges" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "missingScoreTreatment" },
          },
          {
            kind: "Field",
            name: { kind: "Name", value: "judgeNormalization" },
          },
          { kind: "Field", name: { kind: "Name", value: "tieBreakSequence" } },
          { kind: "Field", name: { kind: "Name", value: "decimalPlaces" } },
          {
            kind: "Field",
            name: { kind: "Name", value: "disqualificationHandling" },
          },
          { kind: "Field", name: { kind: "Name", value: "finalistCount" } },
          { kind: "Field", name: { kind: "Name", value: "blindJudging" } },
          { kind: "Field", name: { kind: "Name", value: "activatedAt" } },
          { kind: "Field", name: { kind: "Name", value: "createdAt" } },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ActivateJudgingPolicyMutation,
  ActivateJudgingPolicyMutationVariables
>
export const CreateMediaUploadIntentDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "CreateMediaUploadIntent" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "createMediaUploadIntent" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "intentId" } },
                { kind: "Field", name: { kind: "Name", value: "expiresAt" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "upload" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cloudName" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "apiKey" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "timestamp" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "publicId" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "folder" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "signature" },
                      },
                      { kind: "Field", name: { kind: "Name", value: "eager" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "resourceType" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "allowedFormats" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "maxFileSize" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CreateMediaUploadIntentMutation,
  CreateMediaUploadIntentMutationVariables
>
export const CompleteMediaUploadDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "CompleteMediaUpload" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "intentId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "publicId" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "version" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "signature" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "completeMediaUpload" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "intentId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "intentId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "publicId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "publicId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "version" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "version" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "signature" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "signature" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "assetId" } },
                { kind: "Field", name: { kind: "Name", value: "secureUrl" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CompleteMediaUploadMutation,
  CompleteMediaUploadMutationVariables
>
export const FinalizeSubmissionDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "FinalizeSubmission" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "finalizeSubmission" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "revisionId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionId" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "revisionNumber" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "submittedAt" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submittedByUserId" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionType" },
                },
                { kind: "Field", name: { kind: "Name", value: "snapshot" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "rosterSnapshot" },
                },
                { kind: "Field", name: { kind: "Name", value: "reason" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  FinalizeSubmissionMutation,
  FinalizeSubmissionMutationVariables
>
export const SubmissionReceiptDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "SubmissionReceipt" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "revisionNumber" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionReceipt" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "revisionNumber" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "revisionNumber" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "revisionId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionId" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "revisionNumber" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "submittedAt" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submittedByUserId" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionType" },
                },
                { kind: "Field", name: { kind: "Name", value: "snapshot" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "rosterSnapshot" },
                },
                { kind: "Field", name: { kind: "Name", value: "reason" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SubmissionReceiptQuery,
  SubmissionReceiptQueryVariables
>
export const ReopenSubmissionDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "ReopenSubmission" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "reopenSubmission" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "status" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ReopenSubmissionMutation,
  ReopenSubmissionMutationVariables
>
export const PublicOrganizationsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "PublicOrganizations" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "search" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "publicOrganizations" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "search" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "search" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "name" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "slug" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "description" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "logoUrl" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "status" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "visibility" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PublicOrganizationsQuery,
  PublicOrganizationsQueryVariables
>
export const PublicOrganizationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "PublicOrganization" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "id" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "slug" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "publicOrganization" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "id" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "id" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "slug" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "slug" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                { kind: "Field", name: { kind: "Name", value: "slug" } },
                { kind: "Field", name: { kind: "Name", value: "description" } },
                { kind: "Field", name: { kind: "Name", value: "logoUrl" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "visibility" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PublicOrganizationQuery,
  PublicOrganizationQueryVariables
>
export const OrganizationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "Organization" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "id" } },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "organization" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "id" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "id" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                { kind: "Field", name: { kind: "Name", value: "slug" } },
                { kind: "Field", name: { kind: "Name", value: "description" } },
                { kind: "Field", name: { kind: "Name", value: "logoUrl" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "visibility" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<OrganizationQuery, OrganizationQueryVariables>
export const PendingOrganizationsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "PendingOrganizations" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "pendingOrganizations" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "name" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "slug" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "description" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "logoUrl" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "status" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "visibility" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PendingOrganizationsQuery,
  PendingOrganizationsQueryVariables
>
export const OrganizationMembersDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "OrganizationMembers" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "organizationMembers" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "orgId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "userId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "role" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "status" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "version" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "joinedAt" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "leftAt" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  OrganizationMembersQuery,
  OrganizationMembersQueryVariables
>
export const RegisterOrganizationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RegisterOrganization" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "name" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "slug" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "description" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "registerOrganization" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "name" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "name" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "slug" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "slug" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "description" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "description" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                { kind: "Field", name: { kind: "Name", value: "slug" } },
                { kind: "Field", name: { kind: "Name", value: "description" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "visibility" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RegisterOrganizationMutation,
  RegisterOrganizationMutationVariables
>
export const ActivateOrganizationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "ActivateOrganization" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "activateOrganization" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ActivateOrganizationMutation,
  ActivateOrganizationMutationVariables
>
export const RejectOrganizationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RejectOrganization" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "rejectOrganization" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RejectOrganizationMutation,
  RejectOrganizationMutationVariables
>
export const SuspendOrganizationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "SuspendOrganization" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "suspendOrganization" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SuspendOrganizationMutation,
  SuspendOrganizationMutationVariables
>
export const UpdateOrganizationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "UpdateOrganization" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "name" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "description" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "logoUrl" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "visibility" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "OrgVisibility" },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "updateOrganization" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "name" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "name" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "description" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "description" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "logoUrl" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "logoUrl" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "visibility" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "visibility" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                { kind: "Field", name: { kind: "Name", value: "slug" } },
                { kind: "Field", name: { kind: "Name", value: "description" } },
                { kind: "Field", name: { kind: "Name", value: "logoUrl" } },
                { kind: "Field", name: { kind: "Name", value: "visibility" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpdateOrganizationMutation,
  UpdateOrganizationMutationVariables
>
export const ChangeMemberRoleDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "ChangeMemberRole" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "userId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "role" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "OrgRole" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "changeMemberRole" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "userId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "userId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "role" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "role" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "role" } },
                { kind: "Field", name: { kind: "Name", value: "userId" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChangeMemberRoleMutation,
  ChangeMemberRoleMutationVariables
>
export const RemoveMemberDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RemoveMember" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "userId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "removeMember" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "userId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "userId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RemoveMemberMutation,
  RemoveMemberMutationVariables
>
export const LeaveOrganizationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "LeaveOrganization" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "leaveOrganization" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  LeaveOrganizationMutation,
  LeaveOrganizationMutationVariables
>
export const MyChallengeRegistrationsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "MyChallengeRegistrations" },
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "myChallengeRegistrations" },
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "userId" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "registrationAnswers" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "termsVersion" },
                },
                { kind: "Field", name: { kind: "Name", value: "termsId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "formVersionId" },
                },
                { kind: "Field", name: { kind: "Name", value: "submittedAt" } },
                { kind: "Field", name: { kind: "Name", value: "decidedAt" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  MyChallengeRegistrationsQuery,
  MyChallengeRegistrationsQueryVariables
>
export const ChallengeRegistrationsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ChallengeRegistrations" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "status" },
          },
          type: {
            kind: "NamedType",
            name: { kind: "Name", value: "RegistrationStatus" },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challengeRegistrations" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "status" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "status" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "userId" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "registrationAnswers" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "termsVersion" },
                },
                { kind: "Field", name: { kind: "Name", value: "termsId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "formVersionId" },
                },
                { kind: "Field", name: { kind: "Name", value: "submittedAt" } },
                { kind: "Field", name: { kind: "Name", value: "decidedAt" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChallengeRegistrationsQuery,
  ChallengeRegistrationsQueryVariables
>
export const ChallengeParticipantsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ChallengeParticipants" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challengeParticipants" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "userId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "registrationId" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "joinedAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChallengeParticipantsQuery,
  ChallengeParticipantsQueryVariables
>
export const ChallengeRoundsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ChallengeRounds" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challengeRounds" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "sequence" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionOpensAt" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionClosesAt" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "judgingOpensAt" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "judgingClosesAt" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "plannedResultsAt" },
                },
                { kind: "Field", name: { kind: "Name", value: "version" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChallengeRoundsQuery,
  ChallengeRoundsQueryVariables
>
export const ChallengeOperationalPhaseDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ChallengeOperationalPhase" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challengeOperationalPhase" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChallengeOperationalPhaseQuery,
  ChallengeOperationalPhaseQueryVariables
>
export const ChallengeRegistrationConfigurationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ChallengeRegistrationConfiguration" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challengeRegistrationConfiguration" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "form" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "versionNumber" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "status" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "eligibilityNotice" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "activatedAt" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "fields" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "key" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "label" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "type" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "required" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "options" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "maximumLength" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "terms" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "versionNumber" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "status" },
                      },
                      { kind: "Field", name: { kind: "Name", value: "title" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "content" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "activatedAt" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChallengeRegistrationConfigurationQuery,
  ChallengeRegistrationConfigurationQueryVariables
>
export const ChallengePublishReadinessDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ChallengePublishReadiness" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challengePublishReadiness" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "ready" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "issues" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "code" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "message" },
                      },
                      { kind: "Field", name: { kind: "Name", value: "field" } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChallengePublishReadinessQuery,
  ChallengePublishReadinessQueryVariables
>
export const RegisterForChallengeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RegisterForChallenge" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "termsId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "formVersionId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "answers" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "JSON" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "registerForChallenge" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "termsId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "termsId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "formVersionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "formVersionId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "answers" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "answers" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "registrationId" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "participantId" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RegisterForChallengeMutation,
  RegisterForChallengeMutationVariables
>
export const ConfigureChallengeRegistrationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "ConfigureChallengeRegistration" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "fields" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "ListType",
              type: {
                kind: "NonNullType",
                type: {
                  kind: "NamedType",
                  name: { kind: "Name", value: "RegistrationFieldInput" },
                },
              },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "eligibilityNotice" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "termsTitle" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "termsContent" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "configureChallengeRegistration" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "fields" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "fields" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "eligibilityNotice" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "eligibilityNotice" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "termsTitle" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "termsTitle" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "termsContent" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "termsContent" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "form" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "versionNumber" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "status" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "eligibilityNotice" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "activatedAt" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "fields" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "key" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "label" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "type" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "required" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "options" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "maximumLength" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "terms" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "versionNumber" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "status" },
                      },
                      { kind: "Field", name: { kind: "Name", value: "title" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "content" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "activatedAt" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ConfigureChallengeRegistrationMutation,
  ConfigureChallengeRegistrationMutationVariables
>
export const CreateChallengeRoundDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "CreateChallengeRound" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "expectedChallengeVersion" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "round" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "ChallengeRoundScheduleInput" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "createChallengeRound" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "expectedChallengeVersion" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "expectedChallengeVersion" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "round" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "round" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "sequence" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionOpensAt" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionClosesAt" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "judgingOpensAt" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "judgingClosesAt" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "plannedResultsAt" },
                },
                { kind: "Field", name: { kind: "Name", value: "version" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CreateChallengeRoundMutation,
  CreateChallengeRoundMutationVariables
>
export const UpdateChallengeRoundDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "UpdateChallengeRound" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "roundId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "expectedChallengeVersion" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "expectedRoundVersion" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "round" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "ChallengeRoundScheduleInput" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "updateChallengeRound" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "roundId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "roundId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "expectedChallengeVersion" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "expectedChallengeVersion" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "expectedRoundVersion" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "expectedRoundVersion" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "round" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "round" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "sequence" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionOpensAt" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionClosesAt" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "judgingOpensAt" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "judgingClosesAt" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "plannedResultsAt" },
                },
                { kind: "Field", name: { kind: "Name", value: "version" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpdateChallengeRoundMutation,
  UpdateChallengeRoundMutationVariables
>
export const DeleteChallengeRoundDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "DeleteChallengeRound" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "roundId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "expectedChallengeVersion" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "expectedRoundVersion" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "deleteChallengeRound" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "roundId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "roundId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "expectedChallengeVersion" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "expectedChallengeVersion" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "expectedRoundVersion" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "expectedRoundVersion" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DeleteChallengeRoundMutation,
  DeleteChallengeRoundMutationVariables
>
export const WithdrawChallengeRegistrationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "WithdrawChallengeRegistration" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "withdrawChallengeRegistration" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  WithdrawChallengeRegistrationMutation,
  WithdrawChallengeRegistrationMutationVariables
>
export const DecideChallengeRegistrationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "DecideChallengeRegistration" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "registrationId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "decision" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "RegistrationStatus" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "decideChallengeRegistration" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "registrationId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "registrationId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "decision" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "decision" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "registrationId" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "participantId" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DecideChallengeRegistrationMutation,
  DecideChallengeRegistrationMutationVariables
>
export const AdminRevokeUserSessionsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "AdminRevokeUserSessions" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "userId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "adminRevokeUserSessions" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "userId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "userId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  AdminRevokeUserSessionsMutation,
  AdminRevokeUserSessionsMutationVariables
>
export const PseudonymizeUserDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "PseudonymizeUser" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "userId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "pseudonymizeUser" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "userId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "userId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PseudonymizeUserMutation,
  PseudonymizeUserMutationVariables
>
export const CloseOrganizationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "CloseOrganization" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "closeOrganization" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                { kind: "Field", name: { kind: "Name", value: "slug" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "closedAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CloseOrganizationMutation,
  CloseOrganizationMutationVariables
>
export const ChallengeDeadlineChangePreviewDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ChallengeDeadlineChangePreview" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "newDeadline" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "DateTime" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challengeDeadlineChangePreview" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "newDeadline" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "newDeadline" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "currentDeadline" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "proposedDeadline" },
                },
                { kind: "Field", name: { kind: "Name", value: "timezone" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "deltaMinutes" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "currentPhase" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "affectedParticipantCount" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "affectedDraftSubmissionCount" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "finalizedSubmissionCount" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "scheduleVersion" },
                },
                { kind: "Field", name: { kind: "Name", value: "warnings" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChallengeDeadlineChangePreviewQuery,
  ChallengeDeadlineChangePreviewQueryVariables
>
export const ChallengeTracksDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ChallengeTracks" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challengeTracks" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                { kind: "Field", name: { kind: "Name", value: "description" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChallengeTracksQuery,
  ChallengeTracksQueryVariables
>
export const ExportJobStatusDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ExportJobStatus" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "exportId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "exportJobStatus" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "exportId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "exportId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "exportId" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "errorMessage" },
                },
                { kind: "Field", name: { kind: "Name", value: "updatedAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ExportJobStatusQuery,
  ExportJobStatusQueryVariables
>
export const CreateChallengeTrackDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "CreateChallengeTrack" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "name" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "description" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "createChallengeTrack" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "name" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "name" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "description" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "description" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                { kind: "Field", name: { kind: "Name", value: "description" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CreateChallengeTrackMutation,
  CreateChallengeTrackMutationVariables
>
export const UpdateChallengeTrackDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "UpdateChallengeTrack" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "trackId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "name" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "description" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "updateChallengeTrack" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "trackId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "trackId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "name" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "name" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "description" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "description" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                { kind: "Field", name: { kind: "Name", value: "description" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpdateChallengeTrackMutation,
  UpdateChallengeTrackMutationVariables
>
export const DeleteChallengeTrackDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "DeleteChallengeTrack" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "trackId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "deleteChallengeTrack" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "trackId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "trackId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DeleteChallengeTrackMutation,
  DeleteChallengeTrackMutationVariables
>
export const UpdateSubmissionDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "UpdateSubmission" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "title" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "summary" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "techStack" },
          },
          type: {
            kind: "ListType",
            type: {
              kind: "NonNullType",
              type: {
                kind: "NamedType",
                name: { kind: "Name", value: "String" },
              },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "repoUrl" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "deckUrl" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "demoVideoUrl" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "trackId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "adminOverride" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Boolean" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "updateSubmission" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "title" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "title" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "summary" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "summary" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "techStack" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "techStack" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "repoUrl" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "repoUrl" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "deckUrl" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "deckUrl" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "demoVideoUrl" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "demoVideoUrl" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "trackId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "trackId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "adminOverride" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "adminOverride" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "title" } },
                { kind: "Field", name: { kind: "Name", value: "summary" } },
                { kind: "Field", name: { kind: "Name", value: "techStack" } },
                { kind: "Field", name: { kind: "Name", value: "repoUrl" } },
                { kind: "Field", name: { kind: "Name", value: "deckUrl" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "demoVideoUrl" },
                },
                { kind: "Field", name: { kind: "Name", value: "trackId" } },
                { kind: "Field", name: { kind: "Name", value: "locked" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpdateSubmissionMutation,
  UpdateSubmissionMutationVariables
>
export const UpdateAnnouncementDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "UpdateAnnouncement" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "announcementId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "title" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "body" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "updateAnnouncement" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "announcementId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "announcementId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "title" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "title" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "body" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "body" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "title" } },
                { kind: "Field", name: { kind: "Name", value: "body" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  UpdateAnnouncementMutation,
  UpdateAnnouncementMutationVariables
>
export const DeleteAnnouncementDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "DeleteAnnouncement" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "announcementId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "deleteAnnouncement" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "announcementId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "announcementId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DeleteAnnouncementMutation,
  DeleteAnnouncementMutationVariables
>
export const RemoveTeamMemberDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RemoveTeamMember" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "userId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "removeTeamMember" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "userId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "userId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RemoveTeamMemberMutation,
  RemoveTeamMemberMutationVariables
>
export const ExportPostEventDataDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "ExportPostEventData" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "exportPostEventData" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "exportId" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "errorMessage" },
                },
                { kind: "Field", name: { kind: "Name", value: "updatedAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ExportPostEventDataMutation,
  ExportPostEventDataMutationVariables
>
export const TeamsForChallengeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "TeamsForChallenge" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "teamsForChallenge" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "orgId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "challengeId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "name" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "slug" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "description" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "publicVisible" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "maxMembers" },
                            },
                            {
                              kind: "Field",
                              name: {
                                kind: "Name",
                                value: "leadParticipantId",
                              },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "status" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "rosterLocked" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "version" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "roundId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "trackId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  TeamsForChallengeQuery,
  TeamsForChallengeQueryVariables
>
export const SubmissionsForChallengeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "SubmissionsForChallenge" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "submissionsForChallenge" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "orgId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "challengeId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "teamId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "trackId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "title" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "summary" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "techStack" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "repoUrl" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "deckUrl" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "demoVideoUrl" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "status" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "version" },
                            },
                            {
                              kind: "Field",
                              name: {
                                kind: "Name",
                                value: "currentRevisionNumber",
                              },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "locked" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "submittedAt" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "track" },
                              selectionSet: {
                                kind: "SelectionSet",
                                selections: [
                                  {
                                    kind: "Field",
                                    name: { kind: "Name", value: "id" },
                                  },
                                  {
                                    kind: "Field",
                                    name: { kind: "Name", value: "name" },
                                  },
                                ],
                              },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SubmissionsForChallengeQuery,
  SubmissionsForChallengeQueryVariables
>
export const LeaderboardDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "Leaderboard" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "leaderboard" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionId" },
                },
                { kind: "Field", name: { kind: "Name", value: "totalScore" } },
                { kind: "Field", name: { kind: "Name", value: "rank" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<LeaderboardQuery, LeaderboardQueryVariables>
export const AnnouncementsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "Announcements" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "announcements" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "orgId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "challengeId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "authorId" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "title" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "body" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "author" },
                              selectionSet: {
                                kind: "SelectionSet",
                                selections: [
                                  {
                                    kind: "Field",
                                    name: { kind: "Name", value: "id" },
                                  },
                                  {
                                    kind: "Field",
                                    name: {
                                      kind: "Name",
                                      value: "displayName",
                                    },
                                  },
                                  {
                                    kind: "Field",
                                    name: { kind: "Name", value: "avatarUrl" },
                                  },
                                ],
                              },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AnnouncementsQuery, AnnouncementsQueryVariables>
export const MySupportTicketsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "MySupportTickets" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "after" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "first" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "mySupportTickets" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "after" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "after" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "first" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "first" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "edges" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "cursor" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "node" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "id" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "type" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "title" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "description" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "status" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "createdAt" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "pageInfo" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "hasNextPage" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "endCursor" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  MySupportTicketsQuery,
  MySupportTicketsQueryVariables
>
export const OrgDashboardDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "OrgDashboard" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "orgDashboard" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "memberCount" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "challengeCount" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionCount" },
                },
                { kind: "Field", name: { kind: "Name", value: "teamCount" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "engagementScore" },
                },
                { kind: "Field", name: { kind: "Name", value: "computedAt" } },
                { kind: "Field", name: { kind: "Name", value: "source" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<OrgDashboardQuery, OrgDashboardQueryVariables>
export const TeamInvitationsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "TeamInvitations" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "teamInvitations" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "teamId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "invitedUserId" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "invitedEmail" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "expiresAt" } },
                { kind: "Field", name: { kind: "Name", value: "acceptedAt" } },
                { kind: "Field", name: { kind: "Name", value: "revokedAt" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  TeamInvitationsQuery,
  TeamInvitationsQueryVariables
>
export const TeamJoinRequestsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "TeamJoinRequests" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "teamJoinRequests" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "teamId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "participantId" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "message" } },
                { kind: "Field", name: { kind: "Name", value: "decidedAt" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "decidedByUserId" },
                },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  TeamJoinRequestsQuery,
  TeamJoinRequestsQueryVariables
>
export const TeamRosterDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "TeamRoster" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "teamRoster" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "participantId" },
                },
                { kind: "Field", name: { kind: "Name", value: "userId" } },
                { kind: "Field", name: { kind: "Name", value: "role" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "version" } },
                { kind: "Field", name: { kind: "Name", value: "joinedAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TeamRosterQuery, TeamRosterQueryVariables>
export const TeamSubmissionDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "TeamSubmission" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "teamSubmission" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "teamId" } },
                { kind: "Field", name: { kind: "Name", value: "trackId" } },
                { kind: "Field", name: { kind: "Name", value: "title" } },
                { kind: "Field", name: { kind: "Name", value: "summary" } },
                { kind: "Field", name: { kind: "Name", value: "techStack" } },
                { kind: "Field", name: { kind: "Name", value: "repoUrl" } },
                { kind: "Field", name: { kind: "Name", value: "deckUrl" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "demoVideoUrl" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "version" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "currentRevisionNumber" },
                },
                { kind: "Field", name: { kind: "Name", value: "locked" } },
                { kind: "Field", name: { kind: "Name", value: "submittedAt" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<TeamSubmissionQuery, TeamSubmissionQueryVariables>
export const CreateTeamDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "CreateTeam" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "name" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "createTeam" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "name" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "name" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "team" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      { kind: "Field", name: { kind: "Name", value: "orgId" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "challengeId" },
                      },
                      { kind: "Field", name: { kind: "Name", value: "name" } },
                      { kind: "Field", name: { kind: "Name", value: "slug" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "description" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "publicVisible" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "maxMembers" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "leadParticipantId" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "status" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "rosterLocked" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "version" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "roundId" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "trackId" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "createdAt" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<CreateTeamMutation, CreateTeamMutationVariables>
export const TransferTeamLeadDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "TransferTeamLead" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "targetUserId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "transferTeamLead" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "targetUserId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "targetUserId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  TransferTeamLeadMutation,
  TransferTeamLeadMutationVariables
>
export const CreateTeamInvitationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "CreateTeamInvitation" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "invitedUserId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "invitedEmail" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "expiresInHours" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "createTeamInvitation" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "invitedUserId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "invitedUserId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "invitedEmail" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "invitedEmail" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "expiresInHours" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "expiresInHours" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "inviteToken" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "invitation" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      { kind: "Field", name: { kind: "Name", value: "orgId" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "teamId" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "invitedUserId" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "invitedEmail" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "status" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "expiresAt" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "createdAt" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CreateTeamInvitationMutation,
  CreateTeamInvitationMutationVariables
>
export const RespondToTeamInvitationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RespondToTeamInvitation" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "invitationId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "inviteToken" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "response" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "respondToTeamInvitation" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "invitationId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "invitationId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "inviteToken" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "inviteToken" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "response" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "response" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                { kind: "Field", name: { kind: "Name", value: "maxMembers" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RespondToTeamInvitationMutation,
  RespondToTeamInvitationMutationVariables
>
export const MyScorecardsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "MyScorecards" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "myScorecards" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "assignmentId" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionId" },
                },
                { kind: "Field", name: { kind: "Name", value: "rubricId" } },
                { kind: "Field", name: { kind: "Name", value: "judgeUserId" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "overallComment" },
                },
                { kind: "Field", name: { kind: "Name", value: "submittedAt" } },
                { kind: "Field", name: { kind: "Name", value: "reopenedAt" } },
                { kind: "Field", name: { kind: "Name", value: "version" } },
                { kind: "Field", name: { kind: "Name", value: "updatedAt" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "criterionScores" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "criterionId" },
                      },
                      { kind: "Field", name: { kind: "Name", value: "score" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "comment" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "version" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "updatedAt" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<MyScorecardsQuery, MyScorecardsQueryVariables>
export const ChallengeScorecardsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ChallengeScorecards" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challengeScorecards" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "assignmentId" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "submissionId" },
                },
                { kind: "Field", name: { kind: "Name", value: "rubricId" } },
                { kind: "Field", name: { kind: "Name", value: "judgeUserId" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "overallComment" },
                },
                { kind: "Field", name: { kind: "Name", value: "submittedAt" } },
                { kind: "Field", name: { kind: "Name", value: "reopenedAt" } },
                { kind: "Field", name: { kind: "Name", value: "version" } },
                { kind: "Field", name: { kind: "Name", value: "updatedAt" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "criterionScores" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "criterionId" },
                      },
                      { kind: "Field", name: { kind: "Name", value: "score" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "comment" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "version" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "updatedAt" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChallengeScorecardsQuery,
  ChallengeScorecardsQueryVariables
>
export const RevokeTeamInvitationDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RevokeTeamInvitation" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "invitationId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "revokeTeamInvitation" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "invitationId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "invitationId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RevokeTeamInvitationMutation,
  RevokeTeamInvitationMutationVariables
>
export const RequestToJoinTeamDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "RequestToJoinTeam" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "message" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "requestToJoinTeam" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "message" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "message" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "alreadyPending" },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "request" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "teamId" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "participantId" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "status" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "message" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "createdAt" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  RequestToJoinTeamMutation,
  RequestToJoinTeamMutationVariables
>
export const DecideTeamJoinRequestDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "DecideTeamJoinRequest" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "requestId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "decision" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "decideTeamJoinRequest" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "requestId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "requestId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "decision" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "decision" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "teamId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "participantId" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "decidedAt" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "decidedByUserId" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DecideTeamJoinRequestMutation,
  DecideTeamJoinRequestMutationVariables
>
export const WithdrawTeamJoinRequestDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "WithdrawTeamJoinRequest" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "requestId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "withdrawTeamJoinRequest" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "requestId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "requestId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  WithdrawTeamJoinRequestMutation,
  WithdrawTeamJoinRequestMutationVariables
>
export const LeaveTeamDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "LeaveTeam" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "leaveTeam" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<LeaveTeamMutation, LeaveTeamMutationVariables>
export const SetTeamRosterLockDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "SetTeamRosterLock" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "locked" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "Boolean" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "expectedVersion" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "setTeamRosterLock" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "locked" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "locked" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "expectedVersion" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "expectedVersion" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "leadParticipantId" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "rosterLocked" },
                },
                { kind: "Field", name: { kind: "Name", value: "version" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SetTeamRosterLockMutation,
  SetTeamRosterLockMutationVariables
>
export const CreateSubmissionDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "CreateSubmission" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "teamId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "title" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "summary" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "techStack" },
          },
          type: {
            kind: "ListType",
            type: {
              kind: "NonNullType",
              type: {
                kind: "NamedType",
                name: { kind: "Name", value: "String" },
              },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "repoUrl" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "deckUrl" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "demoVideoUrl" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "trackId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "createSubmission" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "teamId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "teamId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "title" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "title" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "summary" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "summary" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "techStack" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "techStack" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "repoUrl" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "repoUrl" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "deckUrl" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "deckUrl" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "demoVideoUrl" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "demoVideoUrl" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "trackId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "trackId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "teamId" } },
                { kind: "Field", name: { kind: "Name", value: "trackId" } },
                { kind: "Field", name: { kind: "Name", value: "title" } },
                { kind: "Field", name: { kind: "Name", value: "summary" } },
                { kind: "Field", name: { kind: "Name", value: "techStack" } },
                { kind: "Field", name: { kind: "Name", value: "repoUrl" } },
                { kind: "Field", name: { kind: "Name", value: "deckUrl" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "demoVideoUrl" },
                },
                { kind: "Field", name: { kind: "Name", value: "locked" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CreateSubmissionMutation,
  CreateSubmissionMutationVariables
>
export const SubmitScoreDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "SubmitScore" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "criterionId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "value" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "Float" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "comment" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "submitScore" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "criterionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "criterionId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "value" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "value" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "comment" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "comment" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<SubmitScoreMutation, SubmitScoreMutationVariables>
export const SubmitScorecardDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "SubmitScorecard" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "overallComment" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "submitScorecard" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "overallComment" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "overallComment" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SubmitScorecardMutation,
  SubmitScorecardMutationVariables
>
export const DeclareJudgeConflictDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "DeclareJudgeConflict" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "declareJudgeConflict" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DeclareJudgeConflictMutation,
  DeclareJudgeConflictMutationVariables
>
export const ConfirmJudgeNoConflictDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "ConfirmJudgeNoConflict" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "submissionId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "confirmJudgeNoConflict" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "submissionId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "submissionId" },
                },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ConfirmJudgeNoConflictMutation,
  ConfirmJudgeNoConflictMutationVariables
>
export const CreateAnnouncementDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "CreateAnnouncement" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "title" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "body" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "createAnnouncement" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "title" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "title" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "body" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "body" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "title" } },
                { kind: "Field", name: { kind: "Name", value: "body" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CreateAnnouncementMutation,
  CreateAnnouncementMutationVariables
>
export const SubmitSupportTicketDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "SubmitSupportTicket" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "type" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "title" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "description" },
          },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "String" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "submitSupportTicket" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "type" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "type" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "title" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "title" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "description" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "description" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "type" } },
                { kind: "Field", name: { kind: "Name", value: "title" } },
                { kind: "Field", name: { kind: "Name", value: "description" } },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "createdAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  SubmitSupportTicketMutation,
  SubmitSupportTicketMutationVariables
>
export const PublishedResultSnapshotDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "PublishedResultSnapshot" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "publishedResultSnapshot" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "versionNumber" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "generatedAt" } },
                { kind: "Field", name: { kind: "Name", value: "publishedAt" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "publishedByUserId" },
                },
                { kind: "Field", name: { kind: "Name", value: "reason" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "entries" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "submissionId" },
                      },
                      { kind: "Field", name: { kind: "Name", value: "rank" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "aggregateScore" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "judgeCount" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "disqualified" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PublishedResultSnapshotQuery,
  PublishedResultSnapshotQueryVariables
>
export const ResultSnapshotVersionsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ResultSnapshotVersions" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "resultSnapshotVersions" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "versionNumber" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "generatedAt" } },
                { kind: "Field", name: { kind: "Name", value: "publishedAt" } },
                { kind: "Field", name: { kind: "Name", value: "reason" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ResultSnapshotVersionsQuery,
  ResultSnapshotVersionsQueryVariables
>
export const ResultSnapshotDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "ResultSnapshot" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "snapshotId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "resultSnapshot" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "snapshotId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "snapshotId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "versionNumber" },
                },
                { kind: "Field", name: { kind: "Name", value: "status" } },
                { kind: "Field", name: { kind: "Name", value: "generatedAt" } },
                { kind: "Field", name: { kind: "Name", value: "publishedAt" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "publishedByUserId" },
                },
                { kind: "Field", name: { kind: "Name", value: "reason" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "entries" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "submissionId" },
                      },
                      { kind: "Field", name: { kind: "Name", value: "rank" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "aggregateScore" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "judgeCount" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "disqualified" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<ResultSnapshotQuery, ResultSnapshotQueryVariables>
export const PrepareResultsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "PrepareResults" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "prepareResults" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "ready" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "issues" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "code" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "message" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "assignmentId" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "submissionId" },
                      },
                    ],
                  },
                },
                { kind: "Field", name: { kind: "Name", value: "policy" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "rubricSnapshot" },
                },
                { kind: "Field", name: { kind: "Name", value: "rubricId" } },
                { kind: "Field", name: { kind: "Name", value: "roundId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "entries" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "submissionId" },
                      },
                      { kind: "Field", name: { kind: "Name", value: "rank" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "aggregateScore" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "judgeCount" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "disqualified" },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "tieBreakData" },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<PrepareResultsQuery, PrepareResultsQueryVariables>
export const PublishResultSnapshotDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "PublishResultSnapshot" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "orgId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "reason" },
          },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "publishResultSnapshot" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "orgId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "orgId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "reason" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "reason" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "published" } },
                { kind: "Field", name: { kind: "Name", value: "snapshotId" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "versionNumber" },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  PublishResultSnapshotMutation,
  PublishResultSnapshotMutationVariables
>
export const ChallengeRealtimeDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "subscription",
      name: { kind: "Name", value: "ChallengeRealtime" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: {
            kind: "Variable",
            name: { kind: "Name", value: "challengeId" },
          },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "challengeRealtime" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "challengeId" },
                value: {
                  kind: "Variable",
                  name: { kind: "Name", value: "challengeId" },
                },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "type" } },
                { kind: "Field", name: { kind: "Name", value: "sequence" } },
                { kind: "Field", name: { kind: "Name", value: "orgId" } },
                { kind: "Field", name: { kind: "Name", value: "challengeId" } },
                { kind: "Field", name: { kind: "Name", value: "entityType" } },
                { kind: "Field", name: { kind: "Name", value: "entityId" } },
                { kind: "Field", name: { kind: "Name", value: "payload" } },
                { kind: "Field", name: { kind: "Name", value: "occurredAt" } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ChallengeRealtimeSubscription,
  ChallengeRealtimeSubscriptionVariables
>
