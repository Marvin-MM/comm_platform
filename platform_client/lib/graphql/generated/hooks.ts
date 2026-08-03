/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] }
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  | T
  | {
      [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never
    }
import { DocumentTypeDecoration } from "@graphql-typed-document-node/core"
import {
  useQuery,
  useInfiniteQuery,
  useMutation,
  UseQueryOptions,
  UseInfiniteQueryOptions,
  InfiniteData,
  UseMutationOptions,
} from "@tanstack/react-query"
import { useFetchData } from "@/lib/graphql/fetcher"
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

export class TypedDocumentString<TResult, TVariables>
  extends String
  implements DocumentTypeDecoration<TResult, TVariables>
{
  __apiType?: NonNullable<
    DocumentTypeDecoration<TResult, TVariables>["__apiType"]
  >
  private value: string
  public __meta__?: Record<string, any> | undefined

  constructor(value: string, __meta__?: Record<string, any> | undefined) {
    super(value)
    this.value = value
    this.__meta__ = __meta__
  }

  override toString(): string & DocumentTypeDecoration<TResult, TVariables> {
    return this.value
  }
}
export const ChallengeFieldsFragmentDoc = new TypedDocumentString(
  `
    fragment ChallengeFields on Challenge {
  id
  orgId
  title
  slug
  description
  administrativeStatus
  operationalPhase
  visibility
  timezone
  registrationMode
  registrationApprovalRequired
  registrationOpensAt
  registrationClosesAt
  teamFormationOpensAt
  teamFormationClosesAt
  startsAt
  endsAt
  submissionDeadline
  tags
  allowMultipleTeams
  resultsPublic
  submissionsPublic
  maxTeamSize
  scheduleVersion
  version
  createdAt
}
    `,
  { fragmentName: "ChallengeFields" }
)
export const JudgingPolicyFieldsFragmentDoc = new TypedDocumentString(
  `
    fragment JudgingPolicyFields on JudgingPolicy {
  id
  roundId
  versionNumber
  status
  method
  trimFraction
  minimumCompletedJudges
  missingScoreTreatment
  judgeNormalization
  tieBreakSequence
  decimalPlaces
  disqualificationHandling
  finalistCount
  blindJudging
  activatedAt
  createdAt
}
    `,
  { fragmentName: "JudgingPolicyFields" }
)
export const ChallengeBySlugDocument = new TypedDocumentString(`
    query ChallengeBySlug($orgId: ID!, $slug: String!) {
  challengeBySlug(orgId: $orgId, slug: $slug) {
    ...ChallengeFields
  }
}
    fragment ChallengeFields on Challenge {
  id
  orgId
  title
  slug
  description
  administrativeStatus
  operationalPhase
  visibility
  timezone
  registrationMode
  registrationApprovalRequired
  registrationOpensAt
  registrationClosesAt
  teamFormationOpensAt
  teamFormationClosesAt
  startsAt
  endsAt
  submissionDeadline
  tags
  allowMultipleTeams
  resultsPublic
  submissionsPublic
  maxTeamSize
  scheduleVersion
  version
  createdAt
}`)

export const useChallengeBySlugQuery = <
  TData = ChallengeBySlugQuery,
  TError = unknown,
>(
  variables: ChallengeBySlugQueryVariables,
  options?: Omit<
    UseQueryOptions<ChallengeBySlugQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<ChallengeBySlugQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<ChallengeBySlugQuery, TError, TData>({
    queryKey: ["ChallengeBySlug", variables],
    queryFn: useFetchData<ChallengeBySlugQuery, ChallengeBySlugQueryVariables>(
      ChallengeBySlugDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteChallengeBySlugQuery = <
  TData = InfiniteData<ChallengeBySlugQuery>,
  TError = unknown,
>(
  variables: ChallengeBySlugQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ChallengeBySlugQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ChallengeBySlugQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    ChallengeBySlugQuery,
    ChallengeBySlugQueryVariables
  >(ChallengeBySlugDocument)
  return useInfiniteQuery<ChallengeBySlugQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["ChallengeBySlug.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const PublicChallengeBySlugDocument = new TypedDocumentString(`
    query PublicChallengeBySlug($orgSlug: String!, $challengeSlug: String!) {
  publicChallengeBySlug(orgSlug: $orgSlug, challengeSlug: $challengeSlug) {
    ...ChallengeFields
  }
}
    fragment ChallengeFields on Challenge {
  id
  orgId
  title
  slug
  description
  administrativeStatus
  operationalPhase
  visibility
  timezone
  registrationMode
  registrationApprovalRequired
  registrationOpensAt
  registrationClosesAt
  teamFormationOpensAt
  teamFormationClosesAt
  startsAt
  endsAt
  submissionDeadline
  tags
  allowMultipleTeams
  resultsPublic
  submissionsPublic
  maxTeamSize
  scheduleVersion
  version
  createdAt
}`)

export const usePublicChallengeBySlugQuery = <
  TData = PublicChallengeBySlugQuery,
  TError = unknown,
>(
  variables: PublicChallengeBySlugQueryVariables,
  options?: Omit<
    UseQueryOptions<PublicChallengeBySlugQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      PublicChallengeBySlugQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<PublicChallengeBySlugQuery, TError, TData>({
    queryKey: ["PublicChallengeBySlug", variables],
    queryFn: useFetchData<
      PublicChallengeBySlugQuery,
      PublicChallengeBySlugQueryVariables
    >(PublicChallengeBySlugDocument).bind(null, variables),
    ...options,
  })
}

export const useInfinitePublicChallengeBySlugQuery = <
  TData = InfiniteData<PublicChallengeBySlugQuery>,
  TError = unknown,
>(
  variables: PublicChallengeBySlugQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<PublicChallengeBySlugQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      PublicChallengeBySlugQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    PublicChallengeBySlugQuery,
    PublicChallengeBySlugQueryVariables
  >(PublicChallengeBySlugDocument)
  return useInfiniteQuery<PublicChallengeBySlugQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "PublicChallengeBySlug.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const RubricDocument = new TypedDocumentString(`
    query Rubric($orgId: ID!, $challengeId: ID!) {
  rubric(orgId: $orgId, challengeId: $challengeId) {
    id
    orgId
    challengeId
    roundId
    versionNumber
    status
    name
    activatedAt
    createdAt
    criteria {
      id
      name
      description
      minimumScore
      maxScore
      precision
      required
      weight
      sortOrder
    }
  }
}
    `)

export const useRubricQuery = <TData = RubricQuery, TError = unknown>(
  variables: RubricQueryVariables,
  options?: Omit<UseQueryOptions<RubricQuery, TError, TData>, "queryKey"> & {
    queryKey?: UseQueryOptions<RubricQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<RubricQuery, TError, TData>({
    queryKey: ["Rubric", variables],
    queryFn: useFetchData<RubricQuery, RubricQueryVariables>(
      RubricDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteRubricQuery = <
  TData = InfiniteData<RubricQuery>,
  TError = unknown,
>(
  variables: RubricQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<RubricQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<RubricQuery, TError, TData>["queryKey"]
  }
) => {
  const query = useFetchData<RubricQuery, RubricQueryVariables>(RubricDocument)
  return useInfiniteQuery<RubricQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["Rubric.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const JudgeAssignmentsDocument = new TypedDocumentString(`
    query JudgeAssignments($orgId: ID!, $challengeId: ID!) {
  judgeAssignments(orgId: $orgId, challengeId: $challengeId) {
    id
    orgId
    challengeId
    userId
    submissionId
    status
    conflictStatus
    conflictReason
    createdAt
  }
}
    `)

export const useJudgeAssignmentsQuery = <
  TData = JudgeAssignmentsQuery,
  TError = unknown,
>(
  variables: JudgeAssignmentsQueryVariables,
  options?: Omit<
    UseQueryOptions<JudgeAssignmentsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<JudgeAssignmentsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<JudgeAssignmentsQuery, TError, TData>({
    queryKey: ["JudgeAssignments", variables],
    queryFn: useFetchData<
      JudgeAssignmentsQuery,
      JudgeAssignmentsQueryVariables
    >(JudgeAssignmentsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteJudgeAssignmentsQuery = <
  TData = InfiniteData<JudgeAssignmentsQuery>,
  TError = unknown,
>(
  variables: JudgeAssignmentsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<JudgeAssignmentsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      JudgeAssignmentsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    JudgeAssignmentsQuery,
    JudgeAssignmentsQueryVariables
  >(JudgeAssignmentsDocument)
  return useInfiniteQuery<JudgeAssignmentsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["JudgeAssignments.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const MyJudgeAssignmentsDocument = new TypedDocumentString(`
    query MyJudgeAssignments($orgId: ID!, $challengeId: ID!) {
  myJudgeAssignments(orgId: $orgId, challengeId: $challengeId) {
    id
    orgId
    challengeId
    userId
    submissionId
    status
    conflictStatus
    conflictReason
    createdAt
  }
}
    `)

export const useMyJudgeAssignmentsQuery = <
  TData = MyJudgeAssignmentsQuery,
  TError = unknown,
>(
  variables: MyJudgeAssignmentsQueryVariables,
  options?: Omit<
    UseQueryOptions<MyJudgeAssignmentsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      MyJudgeAssignmentsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<MyJudgeAssignmentsQuery, TError, TData>({
    queryKey: ["MyJudgeAssignments", variables],
    queryFn: useFetchData<
      MyJudgeAssignmentsQuery,
      MyJudgeAssignmentsQueryVariables
    >(MyJudgeAssignmentsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteMyJudgeAssignmentsQuery = <
  TData = InfiniteData<MyJudgeAssignmentsQuery>,
  TError = unknown,
>(
  variables: MyJudgeAssignmentsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<MyJudgeAssignmentsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      MyJudgeAssignmentsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    MyJudgeAssignmentsQuery,
    MyJudgeAssignmentsQueryVariables
  >(MyJudgeAssignmentsDocument)
  return useInfiniteQuery<MyJudgeAssignmentsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["MyJudgeAssignments.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const AuditLogDocument = new TypedDocumentString(`
    query AuditLog($orgId: ID!, $after: String, $first: Int) {
  auditLog(orgId: $orgId, after: $after, first: $first) {
    edges {
      cursor
      node {
        id
        orgId
        actorUserId
        action
        entityType
        entityId
        diff
        createdAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    `)

export const useAuditLogQuery = <TData = AuditLogQuery, TError = unknown>(
  variables: AuditLogQueryVariables,
  options?: Omit<UseQueryOptions<AuditLogQuery, TError, TData>, "queryKey"> & {
    queryKey?: UseQueryOptions<AuditLogQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<AuditLogQuery, TError, TData>({
    queryKey: ["AuditLog", variables],
    queryFn: useFetchData<AuditLogQuery, AuditLogQueryVariables>(
      AuditLogDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteAuditLogQuery = <
  TData = InfiniteData<AuditLogQuery>,
  TError = unknown,
>(
  variables: AuditLogQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<AuditLogQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<AuditLogQuery, TError, TData>["queryKey"]
  }
) => {
  const query = useFetchData<AuditLogQuery, AuditLogQueryVariables>(
    AuditLogDocument
  )
  return useInfiniteQuery<AuditLogQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["AuditLog.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const PlatformAuditLogDocument = new TypedDocumentString(`
    query PlatformAuditLog($after: String, $first: Int) {
  platformAuditLog(after: $after, first: $first) {
    edges {
      cursor
      node {
        id
        orgId
        actorUserId
        action
        entityType
        entityId
        diff
        createdAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    `)

export const usePlatformAuditLogQuery = <
  TData = PlatformAuditLogQuery,
  TError = unknown,
>(
  variables?: PlatformAuditLogQueryVariables,
  options?: Omit<
    UseQueryOptions<PlatformAuditLogQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<PlatformAuditLogQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<PlatformAuditLogQuery, TError, TData>({
    queryKey:
      variables === undefined
        ? ["PlatformAuditLog"]
        : ["PlatformAuditLog", variables],
    queryFn: useFetchData<
      PlatformAuditLogQuery,
      PlatformAuditLogQueryVariables
    >(PlatformAuditLogDocument).bind(null, variables),
    ...options,
  })
}

export const useInfinitePlatformAuditLogQuery = <
  TData = InfiniteData<PlatformAuditLogQuery>,
  TError = unknown,
>(
  variables: PlatformAuditLogQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<PlatformAuditLogQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      PlatformAuditLogQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    PlatformAuditLogQuery,
    PlatformAuditLogQueryVariables
  >(PlatformAuditLogDocument)
  return useInfiniteQuery<PlatformAuditLogQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["PlatformAuditLog.infinite"]
            : ["PlatformAuditLog.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const MatchmakingPostsDocument = new TypedDocumentString(`
    query MatchmakingPosts($orgId: ID!, $challengeId: ID!, $after: String, $first: Int, $activeOnly: Boolean) {
  matchmakingPosts(
    orgId: $orgId
    challengeId: $challengeId
    after: $after
    first: $first
    activeOnly: $activeOnly
  ) {
    edges {
      cursor
      node {
        id
        orgId
        challengeId
        authorId
        teamId
        kind
        title
        body
        skills
        openRoles
        active
        createdAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    `)

export const useMatchmakingPostsQuery = <
  TData = MatchmakingPostsQuery,
  TError = unknown,
>(
  variables: MatchmakingPostsQueryVariables,
  options?: Omit<
    UseQueryOptions<MatchmakingPostsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<MatchmakingPostsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<MatchmakingPostsQuery, TError, TData>({
    queryKey: ["MatchmakingPosts", variables],
    queryFn: useFetchData<
      MatchmakingPostsQuery,
      MatchmakingPostsQueryVariables
    >(MatchmakingPostsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteMatchmakingPostsQuery = <
  TData = InfiniteData<MatchmakingPostsQuery>,
  TError = unknown,
>(
  variables: MatchmakingPostsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<MatchmakingPostsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      MatchmakingPostsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    MatchmakingPostsQuery,
    MatchmakingPostsQueryVariables
  >(MatchmakingPostsDocument)
  return useInfiniteQuery<MatchmakingPostsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["MatchmakingPosts.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const SubmissionAssetsDocument = new TypedDocumentString(`
    query SubmissionAssets($orgId: ID!, $submissionId: ID!) {
  submissionAssets(orgId: $orgId, submissionId: $submissionId) {
    id
    submissionId
    status
    sortOrder
    secureUrl
    publicId
    width
    height
    errorMessage
  }
}
    `)

export const useSubmissionAssetsQuery = <
  TData = SubmissionAssetsQuery,
  TError = unknown,
>(
  variables: SubmissionAssetsQueryVariables,
  options?: Omit<
    UseQueryOptions<SubmissionAssetsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<SubmissionAssetsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<SubmissionAssetsQuery, TError, TData>({
    queryKey: ["SubmissionAssets", variables],
    queryFn: useFetchData<
      SubmissionAssetsQuery,
      SubmissionAssetsQueryVariables
    >(SubmissionAssetsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteSubmissionAssetsQuery = <
  TData = InfiniteData<SubmissionAssetsQuery>,
  TError = unknown,
>(
  variables: SubmissionAssetsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<SubmissionAssetsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      SubmissionAssetsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    SubmissionAssetsQuery,
    SubmissionAssetsQueryVariables
  >(SubmissionAssetsDocument)
  return useInfiniteQuery<SubmissionAssetsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["SubmissionAssets.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const AllSupportTicketsDocument = new TypedDocumentString(`
    query AllSupportTickets($after: String, $first: Int) {
  allSupportTickets(after: $after, first: $first) {
    edges {
      cursor
      node {
        id
        userId
        type
        title
        description
        status
        internalNotes
        createdAt
        updatedAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    `)

export const useAllSupportTicketsQuery = <
  TData = AllSupportTicketsQuery,
  TError = unknown,
>(
  variables?: AllSupportTicketsQueryVariables,
  options?: Omit<
    UseQueryOptions<AllSupportTicketsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      AllSupportTicketsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<AllSupportTicketsQuery, TError, TData>({
    queryKey:
      variables === undefined
        ? ["AllSupportTickets"]
        : ["AllSupportTickets", variables],
    queryFn: useFetchData<
      AllSupportTicketsQuery,
      AllSupportTicketsQueryVariables
    >(AllSupportTicketsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteAllSupportTicketsQuery = <
  TData = InfiniteData<AllSupportTicketsQuery>,
  TError = unknown,
>(
  variables: AllSupportTicketsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<AllSupportTicketsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      AllSupportTicketsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    AllSupportTicketsQuery,
    AllSupportTicketsQueryVariables
  >(AllSupportTicketsDocument)
  return useInfiniteQuery<AllSupportTicketsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["AllSupportTickets.infinite"]
            : ["AllSupportTickets.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const DefineRubricDocument = new TypedDocumentString(`
    mutation DefineRubric($orgId: ID!, $challengeId: ID!, $roundId: ID, $name: String!, $criteria: [RubricCriterionInput!]!) {
  defineRubric(
    orgId: $orgId
    challengeId: $challengeId
    roundId: $roundId
    name: $name
    criteria: $criteria
  ) {
    id
    status
    versionNumber
    name
    criteria {
      id
      name
      description
      minimumScore
      maxScore
      precision
      required
      weight
      sortOrder
    }
  }
}
    `)

export const useDefineRubricMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    DefineRubricMutation,
    TError,
    DefineRubricMutationVariables,
    TContext
  >
) => {
  return useMutation<
    DefineRubricMutation,
    TError,
    DefineRubricMutationVariables,
    TContext
  >({
    mutationKey: ["DefineRubric"],
    mutationFn: useFetchData<
      DefineRubricMutation,
      DefineRubricMutationVariables
    >(DefineRubricDocument),
    ...options,
  })
}

export const ActivateRubricDocument = new TypedDocumentString(`
    mutation ActivateRubric($orgId: ID!, $rubricId: ID!, $reason: String) {
  activateRubric(orgId: $orgId, rubricId: $rubricId, reason: $reason) {
    id
    status
    versionNumber
    activatedAt
  }
}
    `)

export const useActivateRubricMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    ActivateRubricMutation,
    TError,
    ActivateRubricMutationVariables,
    TContext
  >
) => {
  return useMutation<
    ActivateRubricMutation,
    TError,
    ActivateRubricMutationVariables,
    TContext
  >({
    mutationKey: ["ActivateRubric"],
    mutationFn: useFetchData<
      ActivateRubricMutation,
      ActivateRubricMutationVariables
    >(ActivateRubricDocument),
    ...options,
  })
}

export const ReopenScorecardDocument = new TypedDocumentString(`
    mutation ReopenScorecard($orgId: ID!, $scorecardId: ID!, $expectedVersion: Int!, $reason: String!) {
  reopenScorecard(
    orgId: $orgId
    scorecardId: $scorecardId
    expectedVersion: $expectedVersion
    reason: $reason
  )
}
    `)

export const useReopenScorecardMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    ReopenScorecardMutation,
    TError,
    ReopenScorecardMutationVariables,
    TContext
  >
) => {
  return useMutation<
    ReopenScorecardMutation,
    TError,
    ReopenScorecardMutationVariables,
    TContext
  >({
    mutationKey: ["ReopenScorecard"],
    mutationFn: useFetchData<
      ReopenScorecardMutation,
      ReopenScorecardMutationVariables
    >(ReopenScorecardDocument),
    ...options,
  })
}

export const AssignJudgeDocument = new TypedDocumentString(`
    mutation AssignJudge($orgId: ID!, $challengeId: ID!, $judgeUserId: ID!, $submissionId: ID) {
  assignJudge(
    orgId: $orgId
    challengeId: $challengeId
    judgeUserId: $judgeUserId
    submissionId: $submissionId
  ) {
    id
    userId
    submissionId
    challengeId
    status
    conflictStatus
  }
}
    `)

export const useAssignJudgeMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    AssignJudgeMutation,
    TError,
    AssignJudgeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    AssignJudgeMutation,
    TError,
    AssignJudgeMutationVariables,
    TContext
  >({
    mutationKey: ["AssignJudge"],
    mutationFn: useFetchData<AssignJudgeMutation, AssignJudgeMutationVariables>(
      AssignJudgeDocument
    ),
    ...options,
  })
}

export const PostMatchmakingListingDocument = new TypedDocumentString(`
    mutation PostMatchmakingListing($orgId: ID!, $challengeId: ID!, $kind: MatchmakingKind!, $title: String!, $body: String!, $skills: [String!], $openRoles: [String!], $teamId: ID) {
  postMatchmakingListing(
    orgId: $orgId
    challengeId: $challengeId
    kind: $kind
    title: $title
    body: $body
    skills: $skills
    openRoles: $openRoles
    teamId: $teamId
  ) {
    id
    kind
    title
    body
    skills
    openRoles
    active
    teamId
    authorId
    createdAt
  }
}
    `)

export const usePostMatchmakingListingMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    PostMatchmakingListingMutation,
    TError,
    PostMatchmakingListingMutationVariables,
    TContext
  >
) => {
  return useMutation<
    PostMatchmakingListingMutation,
    TError,
    PostMatchmakingListingMutationVariables,
    TContext
  >({
    mutationKey: ["PostMatchmakingListing"],
    mutationFn: useFetchData<
      PostMatchmakingListingMutation,
      PostMatchmakingListingMutationVariables
    >(PostMatchmakingListingDocument),
    ...options,
  })
}

export const WithdrawMatchmakingListingDocument = new TypedDocumentString(`
    mutation WithdrawMatchmakingListing($orgId: ID!, $postId: ID!) {
  withdrawMatchmakingListing(orgId: $orgId, postId: $postId)
}
    `)

export const useWithdrawMatchmakingListingMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    WithdrawMatchmakingListingMutation,
    TError,
    WithdrawMatchmakingListingMutationVariables,
    TContext
  >
) => {
  return useMutation<
    WithdrawMatchmakingListingMutation,
    TError,
    WithdrawMatchmakingListingMutationVariables,
    TContext
  >({
    mutationKey: ["WithdrawMatchmakingListing"],
    mutationFn: useFetchData<
      WithdrawMatchmakingListingMutation,
      WithdrawMatchmakingListingMutationVariables
    >(WithdrawMatchmakingListingDocument),
    ...options,
  })
}

export const RemoveSubmissionImageDocument = new TypedDocumentString(`
    mutation RemoveSubmissionImage($orgId: ID!, $assetId: ID!) {
  removeSubmissionImage(orgId: $orgId, assetId: $assetId)
}
    `)

export const useRemoveSubmissionImageMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RemoveSubmissionImageMutation,
    TError,
    RemoveSubmissionImageMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RemoveSubmissionImageMutation,
    TError,
    RemoveSubmissionImageMutationVariables,
    TContext
  >({
    mutationKey: ["RemoveSubmissionImage"],
    mutationFn: useFetchData<
      RemoveSubmissionImageMutation,
      RemoveSubmissionImageMutationVariables
    >(RemoveSubmissionImageDocument),
    ...options,
  })
}

export const UpdateSupportTicketStatusDocument = new TypedDocumentString(`
    mutation UpdateSupportTicketStatus($ticketId: ID!, $status: String!, $internalNotes: String) {
  updateSupportTicketStatus(
    ticketId: $ticketId
    status: $status
    internalNotes: $internalNotes
  ) {
    id
    status
    internalNotes
    updatedAt
  }
}
    `)

export const useUpdateSupportTicketStatusMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    UpdateSupportTicketStatusMutation,
    TError,
    UpdateSupportTicketStatusMutationVariables,
    TContext
  >
) => {
  return useMutation<
    UpdateSupportTicketStatusMutation,
    TError,
    UpdateSupportTicketStatusMutationVariables,
    TContext
  >({
    mutationKey: ["UpdateSupportTicketStatus"],
    mutationFn: useFetchData<
      UpdateSupportTicketStatusMutation,
      UpdateSupportTicketStatusMutationVariables
    >(UpdateSupportTicketStatusDocument),
    ...options,
  })
}

export const PublicChallengesDocument = new TypedDocumentString(`
    query PublicChallenges($orgId: ID, $search: String, $tag: String, $tagsAny: [String!], $administrativeStatus: ChallengeAdministrativeStatus, $startsAfter: DateTime, $startsBefore: DateTime, $endsAfter: DateTime, $endsBefore: DateTime, $registrationOpenOnly: Boolean, $submissionsOpenOnly: Boolean, $after: String, $first: Int) {
  publicChallenges(
    orgId: $orgId
    search: $search
    tag: $tag
    tagsAny: $tagsAny
    administrativeStatus: $administrativeStatus
    startsAfter: $startsAfter
    startsBefore: $startsBefore
    endsAfter: $endsAfter
    endsBefore: $endsBefore
    registrationOpenOnly: $registrationOpenOnly
    submissionsOpenOnly: $submissionsOpenOnly
    after: $after
    first: $first
  ) {
    edges {
      cursor
      node {
        ...ChallengeFields
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    fragment ChallengeFields on Challenge {
  id
  orgId
  title
  slug
  description
  administrativeStatus
  operationalPhase
  visibility
  timezone
  registrationMode
  registrationApprovalRequired
  registrationOpensAt
  registrationClosesAt
  teamFormationOpensAt
  teamFormationClosesAt
  startsAt
  endsAt
  submissionDeadline
  tags
  allowMultipleTeams
  resultsPublic
  submissionsPublic
  maxTeamSize
  scheduleVersion
  version
  createdAt
}`)

export const usePublicChallengesQuery = <
  TData = PublicChallengesQuery,
  TError = unknown,
>(
  variables?: PublicChallengesQueryVariables,
  options?: Omit<
    UseQueryOptions<PublicChallengesQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<PublicChallengesQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<PublicChallengesQuery, TError, TData>({
    queryKey:
      variables === undefined
        ? ["PublicChallenges"]
        : ["PublicChallenges", variables],
    queryFn: useFetchData<
      PublicChallengesQuery,
      PublicChallengesQueryVariables
    >(PublicChallengesDocument).bind(null, variables),
    ...options,
  })
}

export const useInfinitePublicChallengesQuery = <
  TData = InfiniteData<PublicChallengesQuery>,
  TError = unknown,
>(
  variables: PublicChallengesQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<PublicChallengesQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      PublicChallengesQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    PublicChallengesQuery,
    PublicChallengesQueryVariables
  >(PublicChallengesDocument)
  return useInfiniteQuery<PublicChallengesQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["PublicChallenges.infinite"]
            : ["PublicChallenges.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ChallengeDocument = new TypedDocumentString(`
    query Challenge($id: ID!) {
  challenge(id: $id) {
    ...ChallengeFields
  }
}
    fragment ChallengeFields on Challenge {
  id
  orgId
  title
  slug
  description
  administrativeStatus
  operationalPhase
  visibility
  timezone
  registrationMode
  registrationApprovalRequired
  registrationOpensAt
  registrationClosesAt
  teamFormationOpensAt
  teamFormationClosesAt
  startsAt
  endsAt
  submissionDeadline
  tags
  allowMultipleTeams
  resultsPublic
  submissionsPublic
  maxTeamSize
  scheduleVersion
  version
  createdAt
}`)

export const useChallengeQuery = <TData = ChallengeQuery, TError = unknown>(
  variables: ChallengeQueryVariables,
  options?: Omit<UseQueryOptions<ChallengeQuery, TError, TData>, "queryKey"> & {
    queryKey?: UseQueryOptions<ChallengeQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<ChallengeQuery, TError, TData>({
    queryKey: ["Challenge", variables],
    queryFn: useFetchData<ChallengeQuery, ChallengeQueryVariables>(
      ChallengeDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteChallengeQuery = <
  TData = InfiniteData<ChallengeQuery>,
  TError = unknown,
>(
  variables: ChallengeQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ChallengeQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ChallengeQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<ChallengeQuery, ChallengeQueryVariables>(
    ChallengeDocument
  )
  return useInfiniteQuery<ChallengeQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["Challenge.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const OrgChallengesDocument = new TypedDocumentString(`
    query OrgChallenges($orgId: ID!, $after: String, $first: Int) {
  orgChallenges(orgId: $orgId, after: $after, first: $first) {
    edges {
      cursor
      node {
        ...ChallengeFields
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    fragment ChallengeFields on Challenge {
  id
  orgId
  title
  slug
  description
  administrativeStatus
  operationalPhase
  visibility
  timezone
  registrationMode
  registrationApprovalRequired
  registrationOpensAt
  registrationClosesAt
  teamFormationOpensAt
  teamFormationClosesAt
  startsAt
  endsAt
  submissionDeadline
  tags
  allowMultipleTeams
  resultsPublic
  submissionsPublic
  maxTeamSize
  scheduleVersion
  version
  createdAt
}`)

export const useOrgChallengesQuery = <
  TData = OrgChallengesQuery,
  TError = unknown,
>(
  variables: OrgChallengesQueryVariables,
  options?: Omit<
    UseQueryOptions<OrgChallengesQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<OrgChallengesQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<OrgChallengesQuery, TError, TData>({
    queryKey: ["OrgChallenges", variables],
    queryFn: useFetchData<OrgChallengesQuery, OrgChallengesQueryVariables>(
      OrgChallengesDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteOrgChallengesQuery = <
  TData = InfiniteData<OrgChallengesQuery>,
  TError = unknown,
>(
  variables: OrgChallengesQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<OrgChallengesQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      OrgChallengesQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<OrgChallengesQuery, OrgChallengesQueryVariables>(
    OrgChallengesDocument
  )
  return useInfiniteQuery<OrgChallengesQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["OrgChallenges.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const CreateChallengeDocument = new TypedDocumentString(`
    mutation CreateChallenge($orgId: ID!, $title: String!, $slug: String, $description: String) {
  createChallenge(
    orgId: $orgId
    title: $title
    slug: $slug
    description: $description
  ) {
    ...ChallengeFields
  }
}
    fragment ChallengeFields on Challenge {
  id
  orgId
  title
  slug
  description
  administrativeStatus
  operationalPhase
  visibility
  timezone
  registrationMode
  registrationApprovalRequired
  registrationOpensAt
  registrationClosesAt
  teamFormationOpensAt
  teamFormationClosesAt
  startsAt
  endsAt
  submissionDeadline
  tags
  allowMultipleTeams
  resultsPublic
  submissionsPublic
  maxTeamSize
  scheduleVersion
  version
  createdAt
}`)

export const useCreateChallengeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    CreateChallengeMutation,
    TError,
    CreateChallengeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    CreateChallengeMutation,
    TError,
    CreateChallengeMutationVariables,
    TContext
  >({
    mutationKey: ["CreateChallenge"],
    mutationFn: useFetchData<
      CreateChallengeMutation,
      CreateChallengeMutationVariables
    >(CreateChallengeDocument),
    ...options,
  })
}

export const UpdateChallengeDocument = new TypedDocumentString(`
    mutation UpdateChallenge($orgId: ID!, $challengeId: ID!, $title: String, $description: String, $visibility: ChallengeVisibility, $timezone: String, $registrationMode: ChallengeRegistrationMode, $registrationApprovalRequired: Boolean, $registrationOpensAt: DateTime, $registrationClosesAt: DateTime, $teamFormationOpensAt: DateTime, $teamFormationClosesAt: DateTime, $startsAt: DateTime, $endsAt: DateTime, $submissionDeadline: DateTime, $tags: [String!], $allowMultipleTeams: Boolean, $resultsPublic: Boolean, $submissionsPublic: Boolean, $maxTeamSize: Int) {
  updateChallenge(
    orgId: $orgId
    challengeId: $challengeId
    title: $title
    description: $description
    visibility: $visibility
    timezone: $timezone
    registrationMode: $registrationMode
    registrationApprovalRequired: $registrationApprovalRequired
    registrationOpensAt: $registrationOpensAt
    registrationClosesAt: $registrationClosesAt
    teamFormationOpensAt: $teamFormationOpensAt
    teamFormationClosesAt: $teamFormationClosesAt
    startsAt: $startsAt
    endsAt: $endsAt
    submissionDeadline: $submissionDeadline
    tags: $tags
    allowMultipleTeams: $allowMultipleTeams
    resultsPublic: $resultsPublic
    submissionsPublic: $submissionsPublic
    maxTeamSize: $maxTeamSize
  ) {
    ...ChallengeFields
  }
}
    fragment ChallengeFields on Challenge {
  id
  orgId
  title
  slug
  description
  administrativeStatus
  operationalPhase
  visibility
  timezone
  registrationMode
  registrationApprovalRequired
  registrationOpensAt
  registrationClosesAt
  teamFormationOpensAt
  teamFormationClosesAt
  startsAt
  endsAt
  submissionDeadline
  tags
  allowMultipleTeams
  resultsPublic
  submissionsPublic
  maxTeamSize
  scheduleVersion
  version
  createdAt
}`)

export const useUpdateChallengeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    UpdateChallengeMutation,
    TError,
    UpdateChallengeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    UpdateChallengeMutation,
    TError,
    UpdateChallengeMutationVariables,
    TContext
  >({
    mutationKey: ["UpdateChallenge"],
    mutationFn: useFetchData<
      UpdateChallengeMutation,
      UpdateChallengeMutationVariables
    >(UpdateChallengeDocument),
    ...options,
  })
}

export const PublishChallengeDocument = new TypedDocumentString(`
    mutation PublishChallenge($orgId: ID!, $challengeId: ID!) {
  publishChallenge(orgId: $orgId, challengeId: $challengeId) {
    ...ChallengeFields
  }
}
    fragment ChallengeFields on Challenge {
  id
  orgId
  title
  slug
  description
  administrativeStatus
  operationalPhase
  visibility
  timezone
  registrationMode
  registrationApprovalRequired
  registrationOpensAt
  registrationClosesAt
  teamFormationOpensAt
  teamFormationClosesAt
  startsAt
  endsAt
  submissionDeadline
  tags
  allowMultipleTeams
  resultsPublic
  submissionsPublic
  maxTeamSize
  scheduleVersion
  version
  createdAt
}`)

export const usePublishChallengeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    PublishChallengeMutation,
    TError,
    PublishChallengeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    PublishChallengeMutation,
    TError,
    PublishChallengeMutationVariables,
    TContext
  >({
    mutationKey: ["PublishChallenge"],
    mutationFn: useFetchData<
      PublishChallengeMutation,
      PublishChallengeMutationVariables
    >(PublishChallengeDocument),
    ...options,
  })
}

export const PushChallengeDeadlineDocument = new TypedDocumentString(`
    mutation PushChallengeDeadline($orgId: ID!, $challengeId: ID!, $newDeadline: DateTime!, $expectedVersion: Int!, $reason: String!) {
  pushChallengeDeadline(
    orgId: $orgId
    challengeId: $challengeId
    newDeadline: $newDeadline
    expectedVersion: $expectedVersion
    reason: $reason
  ) {
    ...ChallengeFields
  }
}
    fragment ChallengeFields on Challenge {
  id
  orgId
  title
  slug
  description
  administrativeStatus
  operationalPhase
  visibility
  timezone
  registrationMode
  registrationApprovalRequired
  registrationOpensAt
  registrationClosesAt
  teamFormationOpensAt
  teamFormationClosesAt
  startsAt
  endsAt
  submissionDeadline
  tags
  allowMultipleTeams
  resultsPublic
  submissionsPublic
  maxTeamSize
  scheduleVersion
  version
  createdAt
}`)

export const usePushChallengeDeadlineMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    PushChallengeDeadlineMutation,
    TError,
    PushChallengeDeadlineMutationVariables,
    TContext
  >
) => {
  return useMutation<
    PushChallengeDeadlineMutation,
    TError,
    PushChallengeDeadlineMutationVariables,
    TContext
  >({
    mutationKey: ["PushChallengeDeadline"],
    mutationFn: useFetchData<
      PushChallengeDeadlineMutation,
      PushChallengeDeadlineMutationVariables
    >(PushChallengeDeadlineDocument),
    ...options,
  })
}

export const ArchiveChallengeDocument = new TypedDocumentString(`
    mutation ArchiveChallenge($orgId: ID!, $challengeId: ID!) {
  archiveChallenge(orgId: $orgId, challengeId: $challengeId) {
    ...ChallengeFields
  }
}
    fragment ChallengeFields on Challenge {
  id
  orgId
  title
  slug
  description
  administrativeStatus
  operationalPhase
  visibility
  timezone
  registrationMode
  registrationApprovalRequired
  registrationOpensAt
  registrationClosesAt
  teamFormationOpensAt
  teamFormationClosesAt
  startsAt
  endsAt
  submissionDeadline
  tags
  allowMultipleTeams
  resultsPublic
  submissionsPublic
  maxTeamSize
  scheduleVersion
  version
  createdAt
}`)

export const useArchiveChallengeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    ArchiveChallengeMutation,
    TError,
    ArchiveChallengeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    ArchiveChallengeMutation,
    TError,
    ArchiveChallengeMutationVariables,
    TContext
  >({
    mutationKey: ["ArchiveChallenge"],
    mutationFn: useFetchData<
      ArchiveChallengeMutation,
      ArchiveChallengeMutationVariables
    >(ArchiveChallengeDocument),
    ...options,
  })
}

export const MyNotificationsDocument = new TypedDocumentString(`
    query MyNotifications($after: String, $first: Int, $unreadOnly: Boolean, $category: NotificationCategory) {
  myNotifications(
    after: $after
    first: $first
    unreadOnly: $unreadOnly
    category: $category
  ) {
    edges {
      cursor
      node {
        id
        orgId
        challengeId
        category
        title
        body
        linkPath
        readAt
        createdAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    unreadCount
  }
}
    `)

export const useMyNotificationsQuery = <
  TData = MyNotificationsQuery,
  TError = unknown,
>(
  variables?: MyNotificationsQueryVariables,
  options?: Omit<
    UseQueryOptions<MyNotificationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<MyNotificationsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<MyNotificationsQuery, TError, TData>({
    queryKey:
      variables === undefined
        ? ["MyNotifications"]
        : ["MyNotifications", variables],
    queryFn: useFetchData<MyNotificationsQuery, MyNotificationsQueryVariables>(
      MyNotificationsDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteMyNotificationsQuery = <
  TData = InfiniteData<MyNotificationsQuery>,
  TError = unknown,
>(
  variables: MyNotificationsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<MyNotificationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      MyNotificationsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    MyNotificationsQuery,
    MyNotificationsQueryVariables
  >(MyNotificationsDocument)
  return useInfiniteQuery<MyNotificationsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["MyNotifications.infinite"]
            : ["MyNotifications.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const UnreadNotificationCountDocument = new TypedDocumentString(`
    query UnreadNotificationCount {
  unreadNotificationCount
}
    `)

export const useUnreadNotificationCountQuery = <
  TData = UnreadNotificationCountQuery,
  TError = unknown,
>(
  variables?: UnreadNotificationCountQueryVariables,
  options?: Omit<
    UseQueryOptions<UnreadNotificationCountQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      UnreadNotificationCountQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<UnreadNotificationCountQuery, TError, TData>({
    queryKey:
      variables === undefined
        ? ["UnreadNotificationCount"]
        : ["UnreadNotificationCount", variables],
    queryFn: useFetchData<
      UnreadNotificationCountQuery,
      UnreadNotificationCountQueryVariables
    >(UnreadNotificationCountDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteUnreadNotificationCountQuery = <
  TData = InfiniteData<UnreadNotificationCountQuery>,
  TError = unknown,
>(
  variables: UnreadNotificationCountQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<UnreadNotificationCountQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      UnreadNotificationCountQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    UnreadNotificationCountQuery,
    UnreadNotificationCountQueryVariables
  >(UnreadNotificationCountDocument)
  return useInfiniteQuery<UnreadNotificationCountQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["UnreadNotificationCount.infinite"]
            : ["UnreadNotificationCount.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const MarkNotificationReadDocument = new TypedDocumentString(`
    mutation MarkNotificationRead($notificationId: ID!) {
  markNotificationRead(notificationId: $notificationId) {
    unreadCount
  }
}
    `)

export const useMarkNotificationReadMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    MarkNotificationReadMutation,
    TError,
    MarkNotificationReadMutationVariables,
    TContext
  >
) => {
  return useMutation<
    MarkNotificationReadMutation,
    TError,
    MarkNotificationReadMutationVariables,
    TContext
  >({
    mutationKey: ["MarkNotificationRead"],
    mutationFn: useFetchData<
      MarkNotificationReadMutation,
      MarkNotificationReadMutationVariables
    >(MarkNotificationReadDocument),
    ...options,
  })
}

export const MarkAllNotificationsReadDocument = new TypedDocumentString(`
    mutation MarkAllNotificationsRead {
  markAllNotificationsRead
}
    `)

export const useMarkAllNotificationsReadMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    MarkAllNotificationsReadMutation,
    TError,
    MarkAllNotificationsReadMutationVariables,
    TContext
  >
) => {
  return useMutation<
    MarkAllNotificationsReadMutation,
    TError,
    MarkAllNotificationsReadMutationVariables,
    TContext
  >({
    mutationKey: ["MarkAllNotificationsRead"],
    mutationFn: useFetchData<
      MarkAllNotificationsReadMutation,
      MarkAllNotificationsReadMutationVariables
    >(MarkAllNotificationsReadDocument),
    ...options,
  })
}

export const SavedChallengesDocument = new TypedDocumentString(`
    query SavedChallenges($after: String, $first: Int) {
  savedChallenges(after: $after, first: $first) {
    id
    challengeId
    createdAt
    challenge {
      id
      orgId
      title
      slug
      description
      operationalPhase
      administrativeStatus
      submissionDeadline
      timezone
    }
  }
}
    `)

export const useSavedChallengesQuery = <
  TData = SavedChallengesQuery,
  TError = unknown,
>(
  variables?: SavedChallengesQueryVariables,
  options?: Omit<
    UseQueryOptions<SavedChallengesQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<SavedChallengesQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<SavedChallengesQuery, TError, TData>({
    queryKey:
      variables === undefined
        ? ["SavedChallenges"]
        : ["SavedChallenges", variables],
    queryFn: useFetchData<SavedChallengesQuery, SavedChallengesQueryVariables>(
      SavedChallengesDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteSavedChallengesQuery = <
  TData = InfiniteData<SavedChallengesQuery>,
  TError = unknown,
>(
  variables: SavedChallengesQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<SavedChallengesQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      SavedChallengesQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    SavedChallengesQuery,
    SavedChallengesQueryVariables
  >(SavedChallengesDocument)
  return useInfiniteQuery<SavedChallengesQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["SavedChallenges.infinite"]
            : ["SavedChallenges.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const SaveChallengeDocument = new TypedDocumentString(`
    mutation SaveChallenge($challengeId: ID!) {
  saveChallenge(challengeId: $challengeId)
}
    `)

export const useSaveChallengeMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    SaveChallengeMutation,
    TError,
    SaveChallengeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    SaveChallengeMutation,
    TError,
    SaveChallengeMutationVariables,
    TContext
  >({
    mutationKey: ["SaveChallenge"],
    mutationFn: useFetchData<
      SaveChallengeMutation,
      SaveChallengeMutationVariables
    >(SaveChallengeDocument),
    ...options,
  })
}

export const UnsaveChallengeDocument = new TypedDocumentString(`
    mutation UnsaveChallenge($challengeId: ID!) {
  unsaveChallenge(challengeId: $challengeId)
}
    `)

export const useUnsaveChallengeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    UnsaveChallengeMutation,
    TError,
    UnsaveChallengeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    UnsaveChallengeMutation,
    TError,
    UnsaveChallengeMutationVariables,
    TContext
  >({
    mutationKey: ["UnsaveChallenge"],
    mutationFn: useFetchData<
      UnsaveChallengeMutation,
      UnsaveChallengeMutationVariables
    >(UnsaveChallengeDocument),
    ...options,
  })
}

export const ChallengePrizesDocument = new TypedDocumentString(`
    query ChallengePrizes($challengeId: ID!) {
  challengePrizes(challengeId: $challengeId) {
    id
    trackId
    rank
    title
    description
    valueLabel
    position
  }
}
    `)

export const useChallengePrizesQuery = <
  TData = ChallengePrizesQuery,
  TError = unknown,
>(
  variables: ChallengePrizesQueryVariables,
  options?: Omit<
    UseQueryOptions<ChallengePrizesQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<ChallengePrizesQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<ChallengePrizesQuery, TError, TData>({
    queryKey: ["ChallengePrizes", variables],
    queryFn: useFetchData<ChallengePrizesQuery, ChallengePrizesQueryVariables>(
      ChallengePrizesDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteChallengePrizesQuery = <
  TData = InfiniteData<ChallengePrizesQuery>,
  TError = unknown,
>(
  variables: ChallengePrizesQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ChallengePrizesQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ChallengePrizesQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    ChallengePrizesQuery,
    ChallengePrizesQueryVariables
  >(ChallengePrizesDocument)
  return useInfiniteQuery<ChallengePrizesQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["ChallengePrizes.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ChallengeFaqsDocument = new TypedDocumentString(`
    query ChallengeFaqs($challengeId: ID!) {
  challengeFaqs(challengeId: $challengeId) {
    id
    question
    answer
    position
  }
}
    `)

export const useChallengeFaqsQuery = <
  TData = ChallengeFaqsQuery,
  TError = unknown,
>(
  variables: ChallengeFaqsQueryVariables,
  options?: Omit<
    UseQueryOptions<ChallengeFaqsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<ChallengeFaqsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<ChallengeFaqsQuery, TError, TData>({
    queryKey: ["ChallengeFaqs", variables],
    queryFn: useFetchData<ChallengeFaqsQuery, ChallengeFaqsQueryVariables>(
      ChallengeFaqsDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteChallengeFaqsQuery = <
  TData = InfiniteData<ChallengeFaqsQuery>,
  TError = unknown,
>(
  variables: ChallengeFaqsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ChallengeFaqsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ChallengeFaqsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<ChallengeFaqsQuery, ChallengeFaqsQueryVariables>(
    ChallengeFaqsDocument
  )
  return useInfiniteQuery<ChallengeFaqsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["ChallengeFaqs.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const UpsertChallengePrizeDocument = new TypedDocumentString(`
    mutation UpsertChallengePrize($orgId: ID!, $challengeId: ID!, $prizeId: ID, $trackId: ID, $rank: Int, $title: String, $description: String, $valueLabel: String, $position: Int) {
  upsertChallengePrize(
    orgId: $orgId
    challengeId: $challengeId
    prizeId: $prizeId
    trackId: $trackId
    rank: $rank
    title: $title
    description: $description
    valueLabel: $valueLabel
    position: $position
  ) {
    id
    trackId
    rank
    title
    description
    valueLabel
    position
  }
}
    `)

export const useUpsertChallengePrizeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    UpsertChallengePrizeMutation,
    TError,
    UpsertChallengePrizeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    UpsertChallengePrizeMutation,
    TError,
    UpsertChallengePrizeMutationVariables,
    TContext
  >({
    mutationKey: ["UpsertChallengePrize"],
    mutationFn: useFetchData<
      UpsertChallengePrizeMutation,
      UpsertChallengePrizeMutationVariables
    >(UpsertChallengePrizeDocument),
    ...options,
  })
}

export const DeleteChallengePrizeDocument = new TypedDocumentString(`
    mutation DeleteChallengePrize($orgId: ID!, $prizeId: ID!) {
  deleteChallengePrize(orgId: $orgId, prizeId: $prizeId)
}
    `)

export const useDeleteChallengePrizeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    DeleteChallengePrizeMutation,
    TError,
    DeleteChallengePrizeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    DeleteChallengePrizeMutation,
    TError,
    DeleteChallengePrizeMutationVariables,
    TContext
  >({
    mutationKey: ["DeleteChallengePrize"],
    mutationFn: useFetchData<
      DeleteChallengePrizeMutation,
      DeleteChallengePrizeMutationVariables
    >(DeleteChallengePrizeDocument),
    ...options,
  })
}

export const UpsertChallengeFaqDocument = new TypedDocumentString(`
    mutation UpsertChallengeFaq($orgId: ID!, $challengeId: ID!, $faqId: ID, $question: String, $answer: String, $position: Int) {
  upsertChallengeFaq(
    orgId: $orgId
    challengeId: $challengeId
    faqId: $faqId
    question: $question
    answer: $answer
    position: $position
  ) {
    id
    question
    answer
    position
  }
}
    `)

export const useUpsertChallengeFaqMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    UpsertChallengeFaqMutation,
    TError,
    UpsertChallengeFaqMutationVariables,
    TContext
  >
) => {
  return useMutation<
    UpsertChallengeFaqMutation,
    TError,
    UpsertChallengeFaqMutationVariables,
    TContext
  >({
    mutationKey: ["UpsertChallengeFaq"],
    mutationFn: useFetchData<
      UpsertChallengeFaqMutation,
      UpsertChallengeFaqMutationVariables
    >(UpsertChallengeFaqDocument),
    ...options,
  })
}

export const DeleteChallengeFaqDocument = new TypedDocumentString(`
    mutation DeleteChallengeFaq($orgId: ID!, $faqId: ID!) {
  deleteChallengeFaq(orgId: $orgId, faqId: $faqId)
}
    `)

export const useDeleteChallengeFaqMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    DeleteChallengeFaqMutation,
    TError,
    DeleteChallengeFaqMutationVariables,
    TContext
  >
) => {
  return useMutation<
    DeleteChallengeFaqMutation,
    TError,
    DeleteChallengeFaqMutationVariables,
    TContext
  >({
    mutationKey: ["DeleteChallengeFaq"],
    mutationFn: useFetchData<
      DeleteChallengeFaqMutation,
      DeleteChallengeFaqMutationVariables
    >(DeleteChallengeFaqDocument),
    ...options,
  })
}

export const MeDocument = new TypedDocumentString(`
    query Me {
  me {
    id
    email
    displayName
    bio
    skills
    avatarUrl
    linkedInUrl
    githubUrl
    twitterUrl
    emailVerified
    isSuperadmin
    pendingEmailHint
    accountDeletion {
      pending
      requestedAt
      scheduledFor
    }
    createdAt
  }
}
    `)

export const useMeQuery = <TData = MeQuery, TError = unknown>(
  variables?: MeQueryVariables,
  options?: Omit<UseQueryOptions<MeQuery, TError, TData>, "queryKey"> & {
    queryKey?: UseQueryOptions<MeQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<MeQuery, TError, TData>({
    queryKey: variables === undefined ? ["Me"] : ["Me", variables],
    queryFn: useFetchData<MeQuery, MeQueryVariables>(MeDocument).bind(
      null,
      variables
    ),
    ...options,
  })
}

export const useInfiniteMeQuery = <
  TData = InfiniteData<MeQuery>,
  TError = unknown,
>(
  variables: MeQueryVariables,
  options: Omit<UseInfiniteQueryOptions<MeQuery, TError, TData>, "queryKey"> & {
    queryKey?: UseInfiniteQueryOptions<MeQuery, TError, TData>["queryKey"]
  }
) => {
  const query = useFetchData<MeQuery, MeQueryVariables>(MeDocument)
  return useInfiniteQuery<MeQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["Me.infinite"]
            : ["Me.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const MyMembershipsDocument = new TypedDocumentString(`
    query MyMemberships {
  myMemberships {
    id
    orgId
    userId
    role
    status
    version
    joinedAt
    leftAt
    createdAt
  }
}
    `)

export const useMyMembershipsQuery = <
  TData = MyMembershipsQuery,
  TError = unknown,
>(
  variables?: MyMembershipsQueryVariables,
  options?: Omit<
    UseQueryOptions<MyMembershipsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<MyMembershipsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<MyMembershipsQuery, TError, TData>({
    queryKey:
      variables === undefined
        ? ["MyMemberships"]
        : ["MyMemberships", variables],
    queryFn: useFetchData<MyMembershipsQuery, MyMembershipsQueryVariables>(
      MyMembershipsDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteMyMembershipsQuery = <
  TData = InfiniteData<MyMembershipsQuery>,
  TError = unknown,
>(
  variables: MyMembershipsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<MyMembershipsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      MyMembershipsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<MyMembershipsQuery, MyMembershipsQueryVariables>(
    MyMembershipsDocument
  )
  return useInfiniteQuery<MyMembershipsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["MyMemberships.infinite"]
            : ["MyMemberships.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const PublicUserDocument = new TypedDocumentString(`
    query PublicUser($id: ID!) {
  publicUser(id: $id) {
    id
    displayName
    bio
    skills
    avatarUrl
    githubUrl
  }
}
    `)

export const usePublicUserQuery = <TData = PublicUserQuery, TError = unknown>(
  variables: PublicUserQueryVariables,
  options?: Omit<
    UseQueryOptions<PublicUserQuery, TError, TData>,
    "queryKey"
  > & { queryKey?: UseQueryOptions<PublicUserQuery, TError, TData>["queryKey"] }
) => {
  return useQuery<PublicUserQuery, TError, TData>({
    queryKey: ["PublicUser", variables],
    queryFn: useFetchData<PublicUserQuery, PublicUserQueryVariables>(
      PublicUserDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfinitePublicUserQuery = <
  TData = InfiniteData<PublicUserQuery>,
  TError = unknown,
>(
  variables: PublicUserQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<PublicUserQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      PublicUserQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<PublicUserQuery, PublicUserQueryVariables>(
    PublicUserDocument
  )
  return useInfiniteQuery<PublicUserQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["PublicUser.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const RegisterDocument = new TypedDocumentString(`
    mutation Register($email: String!, $password: String!, $displayName: String!, $captchaToken: String) {
  register(
    email: $email
    password: $password
    displayName: $displayName
    captchaToken: $captchaToken
  ) {
    user {
      id
      email
      displayName
      emailVerified
      isSuperadmin
    }
  }
}
    `)

export const useRegisterMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    RegisterMutation,
    TError,
    RegisterMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RegisterMutation,
    TError,
    RegisterMutationVariables,
    TContext
  >({
    mutationKey: ["Register"],
    mutationFn: useFetchData<RegisterMutation, RegisterMutationVariables>(
      RegisterDocument
    ),
    ...options,
  })
}

export const LoginDocument = new TypedDocumentString(`
    mutation Login($email: String!, $password: String!, $captchaToken: String) {
  login(email: $email, password: $password, captchaToken: $captchaToken) {
    user {
      id
      email
      displayName
      emailVerified
      isSuperadmin
    }
  }
}
    `)

export const useLoginMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    LoginMutation,
    TError,
    LoginMutationVariables,
    TContext
  >
) => {
  return useMutation<LoginMutation, TError, LoginMutationVariables, TContext>({
    mutationKey: ["Login"],
    mutationFn: useFetchData<LoginMutation, LoginMutationVariables>(
      LoginDocument
    ),
    ...options,
  })
}

export const LogoutDocument = new TypedDocumentString(`
    mutation Logout {
  logout
}
    `)

export const useLogoutMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    LogoutMutation,
    TError,
    LogoutMutationVariables,
    TContext
  >
) => {
  return useMutation<LogoutMutation, TError, LogoutMutationVariables, TContext>(
    {
      mutationKey: ["Logout"],
      mutationFn: useFetchData<LogoutMutation, LogoutMutationVariables>(
        LogoutDocument
      ),
      ...options,
    }
  )
}

export const LogoutAllDocument = new TypedDocumentString(`
    mutation LogoutAll {
  logoutAll
}
    `)

export const useLogoutAllMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    LogoutAllMutation,
    TError,
    LogoutAllMutationVariables,
    TContext
  >
) => {
  return useMutation<
    LogoutAllMutation,
    TError,
    LogoutAllMutationVariables,
    TContext
  >({
    mutationKey: ["LogoutAll"],
    mutationFn: useFetchData<LogoutAllMutation, LogoutAllMutationVariables>(
      LogoutAllDocument
    ),
    ...options,
  })
}

export const UpdateProfileDocument = new TypedDocumentString(`
    mutation UpdateProfile($displayName: String, $bio: String, $skills: [String!], $linkedInUrl: String, $githubUrl: String, $twitterUrl: String) {
  updateProfile(
    displayName: $displayName
    bio: $bio
    skills: $skills
    linkedInUrl: $linkedInUrl
    githubUrl: $githubUrl
    twitterUrl: $twitterUrl
  ) {
    id
    displayName
    bio
    skills
    avatarUrl
    linkedInUrl
    githubUrl
    twitterUrl
    emailVerified
  }
}
    `)

export const useUpdateProfileMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    UpdateProfileMutation,
    TError,
    UpdateProfileMutationVariables,
    TContext
  >
) => {
  return useMutation<
    UpdateProfileMutation,
    TError,
    UpdateProfileMutationVariables,
    TContext
  >({
    mutationKey: ["UpdateProfile"],
    mutationFn: useFetchData<
      UpdateProfileMutation,
      UpdateProfileMutationVariables
    >(UpdateProfileDocument),
    ...options,
  })
}

export const RequestEmailVerificationCodeDocument = new TypedDocumentString(`
    mutation RequestEmailVerificationCode($email: String!) {
  requestEmailVerificationCode(email: $email) {
    ok
    challengeId
    retryAfterSeconds
    nextRequestAt
  }
}
    `)

export const useRequestEmailVerificationCodeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RequestEmailVerificationCodeMutation,
    TError,
    RequestEmailVerificationCodeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RequestEmailVerificationCodeMutation,
    TError,
    RequestEmailVerificationCodeMutationVariables,
    TContext
  >({
    mutationKey: ["RequestEmailVerificationCode"],
    mutationFn: useFetchData<
      RequestEmailVerificationCodeMutation,
      RequestEmailVerificationCodeMutationVariables
    >(RequestEmailVerificationCodeDocument),
    ...options,
  })
}

export const VerifyEmailCodeDocument = new TypedDocumentString(`
    mutation VerifyEmailCode($challengeId: ID!, $code: String!) {
  verifyEmailCode(challengeId: $challengeId, code: $code)
}
    `)

export const useVerifyEmailCodeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    VerifyEmailCodeMutation,
    TError,
    VerifyEmailCodeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    VerifyEmailCodeMutation,
    TError,
    VerifyEmailCodeMutationVariables,
    TContext
  >({
    mutationKey: ["VerifyEmailCode"],
    mutationFn: useFetchData<
      VerifyEmailCodeMutation,
      VerifyEmailCodeMutationVariables
    >(VerifyEmailCodeDocument),
    ...options,
  })
}

export const RequestPasswordResetCodeDocument = new TypedDocumentString(`
    mutation RequestPasswordResetCode($email: String!) {
  requestPasswordResetCode(email: $email) {
    ok
    challengeId
    retryAfterSeconds
    nextRequestAt
  }
}
    `)

export const useRequestPasswordResetCodeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RequestPasswordResetCodeMutation,
    TError,
    RequestPasswordResetCodeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RequestPasswordResetCodeMutation,
    TError,
    RequestPasswordResetCodeMutationVariables,
    TContext
  >({
    mutationKey: ["RequestPasswordResetCode"],
    mutationFn: useFetchData<
      RequestPasswordResetCodeMutation,
      RequestPasswordResetCodeMutationVariables
    >(RequestPasswordResetCodeDocument),
    ...options,
  })
}

export const SetLastUsedOrganizationDocument = new TypedDocumentString(`
    mutation SetLastUsedOrganization($orgId: ID!) {
  setLastUsedOrganization(orgId: $orgId)
}
    `)

export const useSetLastUsedOrganizationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    SetLastUsedOrganizationMutation,
    TError,
    SetLastUsedOrganizationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    SetLastUsedOrganizationMutation,
    TError,
    SetLastUsedOrganizationMutationVariables,
    TContext
  >({
    mutationKey: ["SetLastUsedOrganization"],
    mutationFn: useFetchData<
      SetLastUsedOrganizationMutation,
      SetLastUsedOrganizationMutationVariables
    >(SetLastUsedOrganizationDocument),
    ...options,
  })
}

export const InitiateOAuthDocument = new TypedDocumentString(`
    mutation InitiateOAuth($provider: OAuthProvider!) {
  initiateOAuth(provider: $provider) {
    authorizationUrl
    state
  }
}
    `)

export const useInitiateOAuthMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    InitiateOAuthMutation,
    TError,
    InitiateOAuthMutationVariables,
    TContext
  >
) => {
  return useMutation<
    InitiateOAuthMutation,
    TError,
    InitiateOAuthMutationVariables,
    TContext
  >({
    mutationKey: ["InitiateOAuth"],
    mutationFn: useFetchData<
      InitiateOAuthMutation,
      InitiateOAuthMutationVariables
    >(InitiateOAuthDocument),
    ...options,
  })
}

export const MySessionsDocument = new TypedDocumentString(`
    query MySessions {
  mySessions {
    reference
    current
    createdAt
    lastSeenAt
    expiresAt
    clientLabel
    networkLabel
  }
}
    `)

export const useMySessionsQuery = <TData = MySessionsQuery, TError = unknown>(
  variables?: MySessionsQueryVariables,
  options?: Omit<
    UseQueryOptions<MySessionsQuery, TError, TData>,
    "queryKey"
  > & { queryKey?: UseQueryOptions<MySessionsQuery, TError, TData>["queryKey"] }
) => {
  return useQuery<MySessionsQuery, TError, TData>({
    queryKey:
      variables === undefined ? ["MySessions"] : ["MySessions", variables],
    queryFn: useFetchData<MySessionsQuery, MySessionsQueryVariables>(
      MySessionsDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteMySessionsQuery = <
  TData = InfiniteData<MySessionsQuery>,
  TError = unknown,
>(
  variables: MySessionsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<MySessionsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      MySessionsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<MySessionsQuery, MySessionsQueryVariables>(
    MySessionsDocument
  )
  return useInfiniteQuery<MySessionsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["MySessions.infinite"]
            : ["MySessions.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const MyLoginMethodsDocument = new TypedDocumentString(`
    query MyLoginMethods {
  myLoginMethods {
    hasPassword
    providers {
      provider
      linkedAt
    }
    canUnlinkProvider
  }
}
    `)

export const useMyLoginMethodsQuery = <
  TData = MyLoginMethodsQuery,
  TError = unknown,
>(
  variables?: MyLoginMethodsQueryVariables,
  options?: Omit<
    UseQueryOptions<MyLoginMethodsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<MyLoginMethodsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<MyLoginMethodsQuery, TError, TData>({
    queryKey:
      variables === undefined
        ? ["MyLoginMethods"]
        : ["MyLoginMethods", variables],
    queryFn: useFetchData<MyLoginMethodsQuery, MyLoginMethodsQueryVariables>(
      MyLoginMethodsDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteMyLoginMethodsQuery = <
  TData = InfiniteData<MyLoginMethodsQuery>,
  TError = unknown,
>(
  variables: MyLoginMethodsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<MyLoginMethodsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      MyLoginMethodsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<MyLoginMethodsQuery, MyLoginMethodsQueryVariables>(
    MyLoginMethodsDocument
  )
  return useInfiniteQuery<MyLoginMethodsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["MyLoginMethods.infinite"]
            : ["MyLoginMethods.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ChangePasswordDocument = new TypedDocumentString(`
    mutation ChangePassword($currentPassword: String!, $newPassword: String!) {
  changePassword(currentPassword: $currentPassword, newPassword: $newPassword)
}
    `)

export const useChangePasswordMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    ChangePasswordMutation,
    TError,
    ChangePasswordMutationVariables,
    TContext
  >
) => {
  return useMutation<
    ChangePasswordMutation,
    TError,
    ChangePasswordMutationVariables,
    TContext
  >({
    mutationKey: ["ChangePassword"],
    mutationFn: useFetchData<
      ChangePasswordMutation,
      ChangePasswordMutationVariables
    >(ChangePasswordDocument),
    ...options,
  })
}

export const RevokeSessionDocument = new TypedDocumentString(`
    mutation RevokeSession($reference: ID!) {
  revokeSession(reference: $reference)
}
    `)

export const useRevokeSessionMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    RevokeSessionMutation,
    TError,
    RevokeSessionMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RevokeSessionMutation,
    TError,
    RevokeSessionMutationVariables,
    TContext
  >({
    mutationKey: ["RevokeSession"],
    mutationFn: useFetchData<
      RevokeSessionMutation,
      RevokeSessionMutationVariables
    >(RevokeSessionDocument),
    ...options,
  })
}

export const RequestEmailChangeDocument = new TypedDocumentString(`
    mutation RequestEmailChange($newEmail: String!, $currentPassword: String) {
  requestEmailChange(newEmail: $newEmail, currentPassword: $currentPassword) {
    ok
    expiresAt
    pendingEmailHint
  }
}
    `)

export const useRequestEmailChangeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RequestEmailChangeMutation,
    TError,
    RequestEmailChangeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RequestEmailChangeMutation,
    TError,
    RequestEmailChangeMutationVariables,
    TContext
  >({
    mutationKey: ["RequestEmailChange"],
    mutationFn: useFetchData<
      RequestEmailChangeMutation,
      RequestEmailChangeMutationVariables
    >(RequestEmailChangeDocument),
    ...options,
  })
}

export const ConfirmEmailChangeDocument = new TypedDocumentString(`
    mutation ConfirmEmailChange($challengeId: ID!, $code: String!) {
  confirmEmailChange(challengeId: $challengeId, code: $code) {
    id
    email
    emailVerified
    pendingEmailHint
  }
}
    `)

export const useConfirmEmailChangeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    ConfirmEmailChangeMutation,
    TError,
    ConfirmEmailChangeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    ConfirmEmailChangeMutation,
    TError,
    ConfirmEmailChangeMutationVariables,
    TContext
  >({
    mutationKey: ["ConfirmEmailChange"],
    mutationFn: useFetchData<
      ConfirmEmailChangeMutation,
      ConfirmEmailChangeMutationVariables
    >(ConfirmEmailChangeDocument),
    ...options,
  })
}

export const LinkOAuthProviderDocument = new TypedDocumentString(`
    mutation LinkOAuthProvider($provider: OAuthProvider!, $currentPassword: String) {
  linkOAuthProvider(provider: $provider, currentPassword: $currentPassword) {
    authorizationUrl
  }
}
    `)

export const useLinkOAuthProviderMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    LinkOAuthProviderMutation,
    TError,
    LinkOAuthProviderMutationVariables,
    TContext
  >
) => {
  return useMutation<
    LinkOAuthProviderMutation,
    TError,
    LinkOAuthProviderMutationVariables,
    TContext
  >({
    mutationKey: ["LinkOAuthProvider"],
    mutationFn: useFetchData<
      LinkOAuthProviderMutation,
      LinkOAuthProviderMutationVariables
    >(LinkOAuthProviderDocument),
    ...options,
  })
}

export const UnlinkOAuthProviderDocument = new TypedDocumentString(`
    mutation UnlinkOAuthProvider($provider: OAuthProvider!, $currentPassword: String) {
  unlinkOAuthProvider(provider: $provider, currentPassword: $currentPassword) {
    hasPassword
    providers {
      provider
      linkedAt
    }
    canUnlinkProvider
  }
}
    `)

export const useUnlinkOAuthProviderMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    UnlinkOAuthProviderMutation,
    TError,
    UnlinkOAuthProviderMutationVariables,
    TContext
  >
) => {
  return useMutation<
    UnlinkOAuthProviderMutation,
    TError,
    UnlinkOAuthProviderMutationVariables,
    TContext
  >({
    mutationKey: ["UnlinkOAuthProvider"],
    mutationFn: useFetchData<
      UnlinkOAuthProviderMutation,
      UnlinkOAuthProviderMutationVariables
    >(UnlinkOAuthProviderDocument),
    ...options,
  })
}

export const RequestAccountDeletionDocument = new TypedDocumentString(`
    mutation RequestAccountDeletion($reason: String, $currentPassword: String) {
  requestAccountDeletion(reason: $reason, currentPassword: $currentPassword) {
    pending
    requestedAt
    scheduledFor
  }
}
    `)

export const useRequestAccountDeletionMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RequestAccountDeletionMutation,
    TError,
    RequestAccountDeletionMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RequestAccountDeletionMutation,
    TError,
    RequestAccountDeletionMutationVariables,
    TContext
  >({
    mutationKey: ["RequestAccountDeletion"],
    mutationFn: useFetchData<
      RequestAccountDeletionMutation,
      RequestAccountDeletionMutationVariables
    >(RequestAccountDeletionDocument),
    ...options,
  })
}

export const CancelAccountDeletionDocument = new TypedDocumentString(`
    mutation CancelAccountDeletion {
  cancelAccountDeletion
}
    `)

export const useCancelAccountDeletionMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    CancelAccountDeletionMutation,
    TError,
    CancelAccountDeletionMutationVariables,
    TContext
  >
) => {
  return useMutation<
    CancelAccountDeletionMutation,
    TError,
    CancelAccountDeletionMutationVariables,
    TContext
  >({
    mutationKey: ["CancelAccountDeletion"],
    mutationFn: useFetchData<
      CancelAccountDeletionMutation,
      CancelAccountDeletionMutationVariables
    >(CancelAccountDeletionDocument),
    ...options,
  })
}

export const InvitationCodesDocument = new TypedDocumentString(`
    query InvitationCodes($orgId: ID!, $after: String, $first: Int) {
  invitationCodes(orgId: $orgId, after: $after, first: $first) {
    edges {
      cursor
      node {
        id
        orgId
        codePrefix
        role
        maxUses
        usesCount
        expiresAt
        createdAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    `)

export const useInvitationCodesQuery = <
  TData = InvitationCodesQuery,
  TError = unknown,
>(
  variables: InvitationCodesQueryVariables,
  options?: Omit<
    UseQueryOptions<InvitationCodesQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<InvitationCodesQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<InvitationCodesQuery, TError, TData>({
    queryKey: ["InvitationCodes", variables],
    queryFn: useFetchData<InvitationCodesQuery, InvitationCodesQueryVariables>(
      InvitationCodesDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteInvitationCodesQuery = <
  TData = InfiniteData<InvitationCodesQuery>,
  TError = unknown,
>(
  variables: InvitationCodesQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<InvitationCodesQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      InvitationCodesQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    InvitationCodesQuery,
    InvitationCodesQueryVariables
  >(InvitationCodesDocument)
  return useInfiniteQuery<InvitationCodesQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["InvitationCodes.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const PendingDirectInvitationsDocument = new TypedDocumentString(`
    query PendingDirectInvitations($orgId: ID!, $after: String, $first: Int) {
  pendingDirectInvitations(orgId: $orgId, after: $after, first: $first) {
    edges {
      cursor
      node {
        id
        orgId
        email
        role
        expiresAt
        createdAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    `)

export const usePendingDirectInvitationsQuery = <
  TData = PendingDirectInvitationsQuery,
  TError = unknown,
>(
  variables: PendingDirectInvitationsQueryVariables,
  options?: Omit<
    UseQueryOptions<PendingDirectInvitationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      PendingDirectInvitationsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<PendingDirectInvitationsQuery, TError, TData>({
    queryKey: ["PendingDirectInvitations", variables],
    queryFn: useFetchData<
      PendingDirectInvitationsQuery,
      PendingDirectInvitationsQueryVariables
    >(PendingDirectInvitationsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfinitePendingDirectInvitationsQuery = <
  TData = InfiniteData<PendingDirectInvitationsQuery>,
  TError = unknown,
>(
  variables: PendingDirectInvitationsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<PendingDirectInvitationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      PendingDirectInvitationsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    PendingDirectInvitationsQuery,
    PendingDirectInvitationsQueryVariables
  >(PendingDirectInvitationsDocument)
  return useInfiniteQuery<PendingDirectInvitationsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "PendingDirectInvitations.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const CheckInvitationCodeDocument = new TypedDocumentString(`
    query CheckInvitationCode($code: String!) {
  checkInvitationCode(code: $code) {
    valid
    orgName
  }
}
    `)

export const useCheckInvitationCodeQuery = <
  TData = CheckInvitationCodeQuery,
  TError = unknown,
>(
  variables: CheckInvitationCodeQueryVariables,
  options?: Omit<
    UseQueryOptions<CheckInvitationCodeQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      CheckInvitationCodeQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<CheckInvitationCodeQuery, TError, TData>({
    queryKey: ["CheckInvitationCode", variables],
    queryFn: useFetchData<
      CheckInvitationCodeQuery,
      CheckInvitationCodeQueryVariables
    >(CheckInvitationCodeDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteCheckInvitationCodeQuery = <
  TData = InfiniteData<CheckInvitationCodeQuery>,
  TError = unknown,
>(
  variables: CheckInvitationCodeQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<CheckInvitationCodeQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      CheckInvitationCodeQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    CheckInvitationCodeQuery,
    CheckInvitationCodeQueryVariables
  >(CheckInvitationCodeDocument)
  return useInfiniteQuery<CheckInvitationCodeQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "CheckInvitationCode.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const CreateInvitationCodeDocument = new TypedDocumentString(`
    mutation CreateInvitationCode($orgId: ID!, $maxUses: Int!, $expiresAt: DateTime, $role: OrgRole) {
  createInvitationCode(
    orgId: $orgId
    maxUses: $maxUses
    expiresAt: $expiresAt
    role: $role
  ) {
    id
    code
    codePrefix
  }
}
    `)

export const useCreateInvitationCodeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    CreateInvitationCodeMutation,
    TError,
    CreateInvitationCodeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    CreateInvitationCodeMutation,
    TError,
    CreateInvitationCodeMutationVariables,
    TContext
  >({
    mutationKey: ["CreateInvitationCode"],
    mutationFn: useFetchData<
      CreateInvitationCodeMutation,
      CreateInvitationCodeMutationVariables
    >(CreateInvitationCodeDocument),
    ...options,
  })
}

export const RevokeInvitationCodeDocument = new TypedDocumentString(`
    mutation RevokeInvitationCode($orgId: ID!, $codeId: ID!) {
  revokeInvitationCode(orgId: $orgId, codeId: $codeId)
}
    `)

export const useRevokeInvitationCodeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RevokeInvitationCodeMutation,
    TError,
    RevokeInvitationCodeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RevokeInvitationCodeMutation,
    TError,
    RevokeInvitationCodeMutationVariables,
    TContext
  >({
    mutationKey: ["RevokeInvitationCode"],
    mutationFn: useFetchData<
      RevokeInvitationCodeMutation,
      RevokeInvitationCodeMutationVariables
    >(RevokeInvitationCodeDocument),
    ...options,
  })
}

export const RedeemInvitationCodeDocument = new TypedDocumentString(`
    mutation RedeemInvitationCode($code: String!) {
  redeemInvitationCode(code: $code) {
    orgId
    membershipId
    alreadyMember
  }
}
    `)

export const useRedeemInvitationCodeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RedeemInvitationCodeMutation,
    TError,
    RedeemInvitationCodeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RedeemInvitationCodeMutation,
    TError,
    RedeemInvitationCodeMutationVariables,
    TContext
  >({
    mutationKey: ["RedeemInvitationCode"],
    mutationFn: useFetchData<
      RedeemInvitationCodeMutation,
      RedeemInvitationCodeMutationVariables
    >(RedeemInvitationCodeDocument),
    ...options,
  })
}

export const SendDirectInvitationDocument = new TypedDocumentString(`
    mutation SendDirectInvitation($orgId: ID!, $email: String!, $role: OrgRole) {
  sendDirectInvitation(orgId: $orgId, email: $email, role: $role) {
    id
    email
    role
    expiresAt
  }
}
    `)

export const useSendDirectInvitationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    SendDirectInvitationMutation,
    TError,
    SendDirectInvitationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    SendDirectInvitationMutation,
    TError,
    SendDirectInvitationMutationVariables,
    TContext
  >({
    mutationKey: ["SendDirectInvitation"],
    mutationFn: useFetchData<
      SendDirectInvitationMutation,
      SendDirectInvitationMutationVariables
    >(SendDirectInvitationDocument),
    ...options,
  })
}

export const AcceptDirectInvitationDocument = new TypedDocumentString(`
    mutation AcceptDirectInvitation($token: String!) {
  acceptDirectInvitation(token: $token) {
    orgId
    membershipId
    alreadyMember
  }
}
    `)

export const useAcceptDirectInvitationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    AcceptDirectInvitationMutation,
    TError,
    AcceptDirectInvitationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    AcceptDirectInvitationMutation,
    TError,
    AcceptDirectInvitationMutationVariables,
    TContext
  >({
    mutationKey: ["AcceptDirectInvitation"],
    mutationFn: useFetchData<
      AcceptDirectInvitationMutation,
      AcceptDirectInvitationMutationVariables
    >(AcceptDirectInvitationDocument),
    ...options,
  })
}

export const RevokeDirectInvitationDocument = new TypedDocumentString(`
    mutation RevokeDirectInvitation($orgId: ID!, $invitationId: ID!) {
  revokeDirectInvitation(orgId: $orgId, invitationId: $invitationId)
}
    `)

export const useRevokeDirectInvitationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RevokeDirectInvitationMutation,
    TError,
    RevokeDirectInvitationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RevokeDirectInvitationMutation,
    TError,
    RevokeDirectInvitationMutationVariables,
    TContext
  >({
    mutationKey: ["RevokeDirectInvitation"],
    mutationFn: useFetchData<
      RevokeDirectInvitationMutation,
      RevokeDirectInvitationMutationVariables
    >(RevokeDirectInvitationDocument),
    ...options,
  })
}

export const JudgingPolicyDocument = new TypedDocumentString(`
    query JudgingPolicy($orgId: ID!, $challengeId: ID!, $roundId: ID) {
  judgingPolicy(orgId: $orgId, challengeId: $challengeId, roundId: $roundId) {
    active {
      ...JudgingPolicyFields
    }
    draft {
      ...JudgingPolicyFields
    }
    effective {
      ...JudgingPolicyFields
    }
  }
}
    fragment JudgingPolicyFields on JudgingPolicy {
  id
  roundId
  versionNumber
  status
  method
  trimFraction
  minimumCompletedJudges
  missingScoreTreatment
  judgeNormalization
  tieBreakSequence
  decimalPlaces
  disqualificationHandling
  finalistCount
  blindJudging
  activatedAt
  createdAt
}`)

export const useJudgingPolicyQuery = <
  TData = JudgingPolicyQuery,
  TError = unknown,
>(
  variables: JudgingPolicyQueryVariables,
  options?: Omit<
    UseQueryOptions<JudgingPolicyQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<JudgingPolicyQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<JudgingPolicyQuery, TError, TData>({
    queryKey: ["JudgingPolicy", variables],
    queryFn: useFetchData<JudgingPolicyQuery, JudgingPolicyQueryVariables>(
      JudgingPolicyDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteJudgingPolicyQuery = <
  TData = InfiniteData<JudgingPolicyQuery>,
  TError = unknown,
>(
  variables: JudgingPolicyQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<JudgingPolicyQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      JudgingPolicyQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<JudgingPolicyQuery, JudgingPolicyQueryVariables>(
    JudgingPolicyDocument
  )
  return useInfiniteQuery<JudgingPolicyQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["JudgingPolicy.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const DefineJudgingPolicyDocument = new TypedDocumentString(`
    mutation DefineJudgingPolicy($orgId: ID!, $challengeId: ID!, $roundId: ID, $method: JudgingMethod, $trimFraction: Float, $minimumCompletedJudges: Int, $missingScoreTreatment: MissingScoreTreatment, $judgeNormalization: JudgeNormalization, $tieBreakSequence: [TieBreakRule!], $decimalPlaces: Int, $disqualificationHandling: DisqualificationHandling, $finalistCount: Int, $blindJudging: Boolean) {
  defineJudgingPolicy(
    orgId: $orgId
    challengeId: $challengeId
    roundId: $roundId
    method: $method
    trimFraction: $trimFraction
    minimumCompletedJudges: $minimumCompletedJudges
    missingScoreTreatment: $missingScoreTreatment
    judgeNormalization: $judgeNormalization
    tieBreakSequence: $tieBreakSequence
    decimalPlaces: $decimalPlaces
    disqualificationHandling: $disqualificationHandling
    finalistCount: $finalistCount
    blindJudging: $blindJudging
  ) {
    ...JudgingPolicyFields
  }
}
    fragment JudgingPolicyFields on JudgingPolicy {
  id
  roundId
  versionNumber
  status
  method
  trimFraction
  minimumCompletedJudges
  missingScoreTreatment
  judgeNormalization
  tieBreakSequence
  decimalPlaces
  disqualificationHandling
  finalistCount
  blindJudging
  activatedAt
  createdAt
}`)

export const useDefineJudgingPolicyMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    DefineJudgingPolicyMutation,
    TError,
    DefineJudgingPolicyMutationVariables,
    TContext
  >
) => {
  return useMutation<
    DefineJudgingPolicyMutation,
    TError,
    DefineJudgingPolicyMutationVariables,
    TContext
  >({
    mutationKey: ["DefineJudgingPolicy"],
    mutationFn: useFetchData<
      DefineJudgingPolicyMutation,
      DefineJudgingPolicyMutationVariables
    >(DefineJudgingPolicyDocument),
    ...options,
  })
}

export const ActivateJudgingPolicyDocument = new TypedDocumentString(`
    mutation ActivateJudgingPolicy($orgId: ID!, $policyId: ID!, $reason: String) {
  activateJudgingPolicy(orgId: $orgId, policyId: $policyId, reason: $reason) {
    ...JudgingPolicyFields
  }
}
    fragment JudgingPolicyFields on JudgingPolicy {
  id
  roundId
  versionNumber
  status
  method
  trimFraction
  minimumCompletedJudges
  missingScoreTreatment
  judgeNormalization
  tieBreakSequence
  decimalPlaces
  disqualificationHandling
  finalistCount
  blindJudging
  activatedAt
  createdAt
}`)

export const useActivateJudgingPolicyMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    ActivateJudgingPolicyMutation,
    TError,
    ActivateJudgingPolicyMutationVariables,
    TContext
  >
) => {
  return useMutation<
    ActivateJudgingPolicyMutation,
    TError,
    ActivateJudgingPolicyMutationVariables,
    TContext
  >({
    mutationKey: ["ActivateJudgingPolicy"],
    mutationFn: useFetchData<
      ActivateJudgingPolicyMutation,
      ActivateJudgingPolicyMutationVariables
    >(ActivateJudgingPolicyDocument),
    ...options,
  })
}

export const CreateMediaUploadIntentDocument = new TypedDocumentString(`
    mutation CreateMediaUploadIntent($orgId: ID!, $submissionId: ID!) {
  createMediaUploadIntent(orgId: $orgId, submissionId: $submissionId) {
    intentId
    expiresAt
    upload {
      cloudName
      apiKey
      timestamp
      publicId
      folder
      signature
      eager
      resourceType
      allowedFormats
      maxFileSize
    }
  }
}
    `)

export const useCreateMediaUploadIntentMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    CreateMediaUploadIntentMutation,
    TError,
    CreateMediaUploadIntentMutationVariables,
    TContext
  >
) => {
  return useMutation<
    CreateMediaUploadIntentMutation,
    TError,
    CreateMediaUploadIntentMutationVariables,
    TContext
  >({
    mutationKey: ["CreateMediaUploadIntent"],
    mutationFn: useFetchData<
      CreateMediaUploadIntentMutation,
      CreateMediaUploadIntentMutationVariables
    >(CreateMediaUploadIntentDocument),
    ...options,
  })
}

export const CompleteMediaUploadDocument = new TypedDocumentString(`
    mutation CompleteMediaUpload($intentId: ID!, $publicId: String!, $version: Int!, $signature: String!) {
  completeMediaUpload(
    intentId: $intentId
    publicId: $publicId
    version: $version
    signature: $signature
  ) {
    assetId
    secureUrl
  }
}
    `)

export const useCompleteMediaUploadMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    CompleteMediaUploadMutation,
    TError,
    CompleteMediaUploadMutationVariables,
    TContext
  >
) => {
  return useMutation<
    CompleteMediaUploadMutation,
    TError,
    CompleteMediaUploadMutationVariables,
    TContext
  >({
    mutationKey: ["CompleteMediaUpload"],
    mutationFn: useFetchData<
      CompleteMediaUploadMutation,
      CompleteMediaUploadMutationVariables
    >(CompleteMediaUploadDocument),
    ...options,
  })
}

export const FinalizeSubmissionDocument = new TypedDocumentString(`
    mutation FinalizeSubmission($orgId: ID!, $submissionId: ID!, $reason: String) {
  finalizeSubmission(orgId: $orgId, submissionId: $submissionId, reason: $reason) {
    revisionId
    submissionId
    revisionNumber
    status
    submittedAt
    submittedByUserId
    submissionType
    snapshot
    rosterSnapshot
    reason
  }
}
    `)

export const useFinalizeSubmissionMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    FinalizeSubmissionMutation,
    TError,
    FinalizeSubmissionMutationVariables,
    TContext
  >
) => {
  return useMutation<
    FinalizeSubmissionMutation,
    TError,
    FinalizeSubmissionMutationVariables,
    TContext
  >({
    mutationKey: ["FinalizeSubmission"],
    mutationFn: useFetchData<
      FinalizeSubmissionMutation,
      FinalizeSubmissionMutationVariables
    >(FinalizeSubmissionDocument),
    ...options,
  })
}

export const SubmissionReceiptDocument = new TypedDocumentString(`
    query SubmissionReceipt($orgId: ID!, $submissionId: ID!, $revisionNumber: Int) {
  submissionReceipt(
    orgId: $orgId
    submissionId: $submissionId
    revisionNumber: $revisionNumber
  ) {
    revisionId
    submissionId
    revisionNumber
    status
    submittedAt
    submittedByUserId
    submissionType
    snapshot
    rosterSnapshot
    reason
  }
}
    `)

export const useSubmissionReceiptQuery = <
  TData = SubmissionReceiptQuery,
  TError = unknown,
>(
  variables: SubmissionReceiptQueryVariables,
  options?: Omit<
    UseQueryOptions<SubmissionReceiptQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      SubmissionReceiptQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<SubmissionReceiptQuery, TError, TData>({
    queryKey: ["SubmissionReceipt", variables],
    queryFn: useFetchData<
      SubmissionReceiptQuery,
      SubmissionReceiptQueryVariables
    >(SubmissionReceiptDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteSubmissionReceiptQuery = <
  TData = InfiniteData<SubmissionReceiptQuery>,
  TError = unknown,
>(
  variables: SubmissionReceiptQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<SubmissionReceiptQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      SubmissionReceiptQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    SubmissionReceiptQuery,
    SubmissionReceiptQueryVariables
  >(SubmissionReceiptDocument)
  return useInfiniteQuery<SubmissionReceiptQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["SubmissionReceipt.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ReopenSubmissionDocument = new TypedDocumentString(`
    mutation ReopenSubmission($orgId: ID!, $submissionId: ID!, $reason: String!) {
  reopenSubmission(orgId: $orgId, submissionId: $submissionId, reason: $reason) {
    status
  }
}
    `)

export const useReopenSubmissionMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    ReopenSubmissionMutation,
    TError,
    ReopenSubmissionMutationVariables,
    TContext
  >
) => {
  return useMutation<
    ReopenSubmissionMutation,
    TError,
    ReopenSubmissionMutationVariables,
    TContext
  >({
    mutationKey: ["ReopenSubmission"],
    mutationFn: useFetchData<
      ReopenSubmissionMutation,
      ReopenSubmissionMutationVariables
    >(ReopenSubmissionDocument),
    ...options,
  })
}

export const PublicOrganizationsDocument = new TypedDocumentString(`
    query PublicOrganizations($search: String, $after: String, $first: Int) {
  publicOrganizations(search: $search, after: $after, first: $first) {
    edges {
      cursor
      node {
        id
        name
        slug
        description
        logoUrl
        status
        visibility
        createdAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    `)

export const usePublicOrganizationsQuery = <
  TData = PublicOrganizationsQuery,
  TError = unknown,
>(
  variables?: PublicOrganizationsQueryVariables,
  options?: Omit<
    UseQueryOptions<PublicOrganizationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      PublicOrganizationsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<PublicOrganizationsQuery, TError, TData>({
    queryKey:
      variables === undefined
        ? ["PublicOrganizations"]
        : ["PublicOrganizations", variables],
    queryFn: useFetchData<
      PublicOrganizationsQuery,
      PublicOrganizationsQueryVariables
    >(PublicOrganizationsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfinitePublicOrganizationsQuery = <
  TData = InfiniteData<PublicOrganizationsQuery>,
  TError = unknown,
>(
  variables: PublicOrganizationsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<PublicOrganizationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      PublicOrganizationsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    PublicOrganizationsQuery,
    PublicOrganizationsQueryVariables
  >(PublicOrganizationsDocument)
  return useInfiniteQuery<PublicOrganizationsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["PublicOrganizations.infinite"]
            : ["PublicOrganizations.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const PublicOrganizationDocument = new TypedDocumentString(`
    query PublicOrganization($id: ID, $slug: String) {
  publicOrganization(id: $id, slug: $slug) {
    id
    name
    slug
    description
    logoUrl
    status
    visibility
    createdAt
  }
}
    `)

export const usePublicOrganizationQuery = <
  TData = PublicOrganizationQuery,
  TError = unknown,
>(
  variables?: PublicOrganizationQueryVariables,
  options?: Omit<
    UseQueryOptions<PublicOrganizationQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      PublicOrganizationQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<PublicOrganizationQuery, TError, TData>({
    queryKey:
      variables === undefined
        ? ["PublicOrganization"]
        : ["PublicOrganization", variables],
    queryFn: useFetchData<
      PublicOrganizationQuery,
      PublicOrganizationQueryVariables
    >(PublicOrganizationDocument).bind(null, variables),
    ...options,
  })
}

export const useInfinitePublicOrganizationQuery = <
  TData = InfiniteData<PublicOrganizationQuery>,
  TError = unknown,
>(
  variables: PublicOrganizationQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<PublicOrganizationQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      PublicOrganizationQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    PublicOrganizationQuery,
    PublicOrganizationQueryVariables
  >(PublicOrganizationDocument)
  return useInfiniteQuery<PublicOrganizationQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["PublicOrganization.infinite"]
            : ["PublicOrganization.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const OrganizationDocument = new TypedDocumentString(`
    query Organization($id: ID!) {
  organization(id: $id) {
    id
    name
    slug
    description
    logoUrl
    status
    visibility
    createdAt
  }
}
    `)

export const useOrganizationQuery = <
  TData = OrganizationQuery,
  TError = unknown,
>(
  variables: OrganizationQueryVariables,
  options?: Omit<
    UseQueryOptions<OrganizationQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<OrganizationQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<OrganizationQuery, TError, TData>({
    queryKey: ["Organization", variables],
    queryFn: useFetchData<OrganizationQuery, OrganizationQueryVariables>(
      OrganizationDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteOrganizationQuery = <
  TData = InfiniteData<OrganizationQuery>,
  TError = unknown,
>(
  variables: OrganizationQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<OrganizationQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      OrganizationQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<OrganizationQuery, OrganizationQueryVariables>(
    OrganizationDocument
  )
  return useInfiniteQuery<OrganizationQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["Organization.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const PendingOrganizationsDocument = new TypedDocumentString(`
    query PendingOrganizations($after: String, $first: Int) {
  pendingOrganizations(after: $after, first: $first) {
    edges {
      cursor
      node {
        id
        name
        slug
        description
        logoUrl
        status
        visibility
        createdAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    `)

export const usePendingOrganizationsQuery = <
  TData = PendingOrganizationsQuery,
  TError = unknown,
>(
  variables?: PendingOrganizationsQueryVariables,
  options?: Omit<
    UseQueryOptions<PendingOrganizationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      PendingOrganizationsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<PendingOrganizationsQuery, TError, TData>({
    queryKey:
      variables === undefined
        ? ["PendingOrganizations"]
        : ["PendingOrganizations", variables],
    queryFn: useFetchData<
      PendingOrganizationsQuery,
      PendingOrganizationsQueryVariables
    >(PendingOrganizationsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfinitePendingOrganizationsQuery = <
  TData = InfiniteData<PendingOrganizationsQuery>,
  TError = unknown,
>(
  variables: PendingOrganizationsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<PendingOrganizationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      PendingOrganizationsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    PendingOrganizationsQuery,
    PendingOrganizationsQueryVariables
  >(PendingOrganizationsDocument)
  return useInfiniteQuery<PendingOrganizationsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["PendingOrganizations.infinite"]
            : ["PendingOrganizations.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const OrganizationMembersDocument = new TypedDocumentString(`
    query OrganizationMembers($orgId: ID!, $after: String, $first: Int) {
  organizationMembers(orgId: $orgId, after: $after, first: $first) {
    edges {
      cursor
      node {
        id
        orgId
        userId
        role
        status
        version
        joinedAt
        leftAt
        createdAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    `)

export const useOrganizationMembersQuery = <
  TData = OrganizationMembersQuery,
  TError = unknown,
>(
  variables: OrganizationMembersQueryVariables,
  options?: Omit<
    UseQueryOptions<OrganizationMembersQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      OrganizationMembersQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<OrganizationMembersQuery, TError, TData>({
    queryKey: ["OrganizationMembers", variables],
    queryFn: useFetchData<
      OrganizationMembersQuery,
      OrganizationMembersQueryVariables
    >(OrganizationMembersDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteOrganizationMembersQuery = <
  TData = InfiniteData<OrganizationMembersQuery>,
  TError = unknown,
>(
  variables: OrganizationMembersQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<OrganizationMembersQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      OrganizationMembersQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    OrganizationMembersQuery,
    OrganizationMembersQueryVariables
  >(OrganizationMembersDocument)
  return useInfiniteQuery<OrganizationMembersQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "OrganizationMembers.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const RegisterOrganizationDocument = new TypedDocumentString(`
    mutation RegisterOrganization($name: String!, $slug: String, $description: String) {
  registerOrganization(name: $name, slug: $slug, description: $description) {
    id
    name
    slug
    description
    status
    visibility
  }
}
    `)

export const useRegisterOrganizationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RegisterOrganizationMutation,
    TError,
    RegisterOrganizationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RegisterOrganizationMutation,
    TError,
    RegisterOrganizationMutationVariables,
    TContext
  >({
    mutationKey: ["RegisterOrganization"],
    mutationFn: useFetchData<
      RegisterOrganizationMutation,
      RegisterOrganizationMutationVariables
    >(RegisterOrganizationDocument),
    ...options,
  })
}

export const ActivateOrganizationDocument = new TypedDocumentString(`
    mutation ActivateOrganization($orgId: ID!, $reason: String) {
  activateOrganization(orgId: $orgId, reason: $reason) {
    id
    status
  }
}
    `)

export const useActivateOrganizationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    ActivateOrganizationMutation,
    TError,
    ActivateOrganizationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    ActivateOrganizationMutation,
    TError,
    ActivateOrganizationMutationVariables,
    TContext
  >({
    mutationKey: ["ActivateOrganization"],
    mutationFn: useFetchData<
      ActivateOrganizationMutation,
      ActivateOrganizationMutationVariables
    >(ActivateOrganizationDocument),
    ...options,
  })
}

export const RejectOrganizationDocument = new TypedDocumentString(`
    mutation RejectOrganization($orgId: ID!, $reason: String) {
  rejectOrganization(orgId: $orgId, reason: $reason) {
    id
    status
  }
}
    `)

export const useRejectOrganizationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RejectOrganizationMutation,
    TError,
    RejectOrganizationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RejectOrganizationMutation,
    TError,
    RejectOrganizationMutationVariables,
    TContext
  >({
    mutationKey: ["RejectOrganization"],
    mutationFn: useFetchData<
      RejectOrganizationMutation,
      RejectOrganizationMutationVariables
    >(RejectOrganizationDocument),
    ...options,
  })
}

export const SuspendOrganizationDocument = new TypedDocumentString(`
    mutation SuspendOrganization($orgId: ID!, $reason: String) {
  suspendOrganization(orgId: $orgId, reason: $reason) {
    id
    status
  }
}
    `)

export const useSuspendOrganizationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    SuspendOrganizationMutation,
    TError,
    SuspendOrganizationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    SuspendOrganizationMutation,
    TError,
    SuspendOrganizationMutationVariables,
    TContext
  >({
    mutationKey: ["SuspendOrganization"],
    mutationFn: useFetchData<
      SuspendOrganizationMutation,
      SuspendOrganizationMutationVariables
    >(SuspendOrganizationDocument),
    ...options,
  })
}

export const UpdateOrganizationDocument = new TypedDocumentString(`
    mutation UpdateOrganization($orgId: ID!, $name: String, $description: String, $logoUrl: String, $visibility: OrgVisibility) {
  updateOrganization(
    orgId: $orgId
    name: $name
    description: $description
    logoUrl: $logoUrl
    visibility: $visibility
  ) {
    id
    name
    slug
    description
    logoUrl
    visibility
    status
  }
}
    `)

export const useUpdateOrganizationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    UpdateOrganizationMutation,
    TError,
    UpdateOrganizationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    UpdateOrganizationMutation,
    TError,
    UpdateOrganizationMutationVariables,
    TContext
  >({
    mutationKey: ["UpdateOrganization"],
    mutationFn: useFetchData<
      UpdateOrganizationMutation,
      UpdateOrganizationMutationVariables
    >(UpdateOrganizationDocument),
    ...options,
  })
}

export const ChangeMemberRoleDocument = new TypedDocumentString(`
    mutation ChangeMemberRole($orgId: ID!, $userId: ID!, $role: OrgRole!) {
  changeMemberRole(orgId: $orgId, userId: $userId, role: $role) {
    id
    role
    userId
  }
}
    `)

export const useChangeMemberRoleMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    ChangeMemberRoleMutation,
    TError,
    ChangeMemberRoleMutationVariables,
    TContext
  >
) => {
  return useMutation<
    ChangeMemberRoleMutation,
    TError,
    ChangeMemberRoleMutationVariables,
    TContext
  >({
    mutationKey: ["ChangeMemberRole"],
    mutationFn: useFetchData<
      ChangeMemberRoleMutation,
      ChangeMemberRoleMutationVariables
    >(ChangeMemberRoleDocument),
    ...options,
  })
}

export const RemoveMemberDocument = new TypedDocumentString(`
    mutation RemoveMember($orgId: ID!, $userId: ID!) {
  removeMember(orgId: $orgId, userId: $userId)
}
    `)

export const useRemoveMemberMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    RemoveMemberMutation,
    TError,
    RemoveMemberMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RemoveMemberMutation,
    TError,
    RemoveMemberMutationVariables,
    TContext
  >({
    mutationKey: ["RemoveMember"],
    mutationFn: useFetchData<
      RemoveMemberMutation,
      RemoveMemberMutationVariables
    >(RemoveMemberDocument),
    ...options,
  })
}

export const LeaveOrganizationDocument = new TypedDocumentString(`
    mutation LeaveOrganization($orgId: ID!) {
  leaveOrganization(orgId: $orgId)
}
    `)

export const useLeaveOrganizationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    LeaveOrganizationMutation,
    TError,
    LeaveOrganizationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    LeaveOrganizationMutation,
    TError,
    LeaveOrganizationMutationVariables,
    TContext
  >({
    mutationKey: ["LeaveOrganization"],
    mutationFn: useFetchData<
      LeaveOrganizationMutation,
      LeaveOrganizationMutationVariables
    >(LeaveOrganizationDocument),
    ...options,
  })
}

export const MyChallengeRegistrationsDocument = new TypedDocumentString(`
    query MyChallengeRegistrations {
  myChallengeRegistrations {
    id
    orgId
    challengeId
    userId
    status
    registrationAnswers
    termsVersion
    termsId
    formVersionId
    submittedAt
    decidedAt
    createdAt
  }
}
    `)

export const useMyChallengeRegistrationsQuery = <
  TData = MyChallengeRegistrationsQuery,
  TError = unknown,
>(
  variables?: MyChallengeRegistrationsQueryVariables,
  options?: Omit<
    UseQueryOptions<MyChallengeRegistrationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      MyChallengeRegistrationsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<MyChallengeRegistrationsQuery, TError, TData>({
    queryKey:
      variables === undefined
        ? ["MyChallengeRegistrations"]
        : ["MyChallengeRegistrations", variables],
    queryFn: useFetchData<
      MyChallengeRegistrationsQuery,
      MyChallengeRegistrationsQueryVariables
    >(MyChallengeRegistrationsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteMyChallengeRegistrationsQuery = <
  TData = InfiniteData<MyChallengeRegistrationsQuery>,
  TError = unknown,
>(
  variables: MyChallengeRegistrationsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<MyChallengeRegistrationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      MyChallengeRegistrationsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    MyChallengeRegistrationsQuery,
    MyChallengeRegistrationsQueryVariables
  >(MyChallengeRegistrationsDocument)
  return useInfiniteQuery<MyChallengeRegistrationsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["MyChallengeRegistrations.infinite"]
            : ["MyChallengeRegistrations.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ChallengeRegistrationsDocument = new TypedDocumentString(`
    query ChallengeRegistrations($orgId: ID!, $challengeId: ID!, $status: RegistrationStatus) {
  challengeRegistrations(
    orgId: $orgId
    challengeId: $challengeId
    status: $status
  ) {
    id
    orgId
    challengeId
    userId
    status
    registrationAnswers
    termsVersion
    termsId
    formVersionId
    submittedAt
    decidedAt
    createdAt
  }
}
    `)

export const useChallengeRegistrationsQuery = <
  TData = ChallengeRegistrationsQuery,
  TError = unknown,
>(
  variables: ChallengeRegistrationsQueryVariables,
  options?: Omit<
    UseQueryOptions<ChallengeRegistrationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      ChallengeRegistrationsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<ChallengeRegistrationsQuery, TError, TData>({
    queryKey: ["ChallengeRegistrations", variables],
    queryFn: useFetchData<
      ChallengeRegistrationsQuery,
      ChallengeRegistrationsQueryVariables
    >(ChallengeRegistrationsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteChallengeRegistrationsQuery = <
  TData = InfiniteData<ChallengeRegistrationsQuery>,
  TError = unknown,
>(
  variables: ChallengeRegistrationsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ChallengeRegistrationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ChallengeRegistrationsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    ChallengeRegistrationsQuery,
    ChallengeRegistrationsQueryVariables
  >(ChallengeRegistrationsDocument)
  return useInfiniteQuery<ChallengeRegistrationsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "ChallengeRegistrations.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ChallengeParticipantsDocument = new TypedDocumentString(`
    query ChallengeParticipants($orgId: ID!, $challengeId: ID!) {
  challengeParticipants(orgId: $orgId, challengeId: $challengeId) {
    id
    orgId
    challengeId
    userId
    registrationId
    status
    joinedAt
  }
}
    `)

export const useChallengeParticipantsQuery = <
  TData = ChallengeParticipantsQuery,
  TError = unknown,
>(
  variables: ChallengeParticipantsQueryVariables,
  options?: Omit<
    UseQueryOptions<ChallengeParticipantsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      ChallengeParticipantsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<ChallengeParticipantsQuery, TError, TData>({
    queryKey: ["ChallengeParticipants", variables],
    queryFn: useFetchData<
      ChallengeParticipantsQuery,
      ChallengeParticipantsQueryVariables
    >(ChallengeParticipantsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteChallengeParticipantsQuery = <
  TData = InfiniteData<ChallengeParticipantsQuery>,
  TError = unknown,
>(
  variables: ChallengeParticipantsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ChallengeParticipantsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ChallengeParticipantsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    ChallengeParticipantsQuery,
    ChallengeParticipantsQueryVariables
  >(ChallengeParticipantsDocument)
  return useInfiniteQuery<ChallengeParticipantsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "ChallengeParticipants.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ChallengeRoundsDocument = new TypedDocumentString(`
    query ChallengeRounds($orgId: ID!, $challengeId: ID!) {
  challengeRounds(orgId: $orgId, challengeId: $challengeId) {
    id
    orgId
    challengeId
    sequence
    name
    submissionOpensAt
    submissionClosesAt
    judgingOpensAt
    judgingClosesAt
    plannedResultsAt
    version
  }
}
    `)

export const useChallengeRoundsQuery = <
  TData = ChallengeRoundsQuery,
  TError = unknown,
>(
  variables: ChallengeRoundsQueryVariables,
  options?: Omit<
    UseQueryOptions<ChallengeRoundsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<ChallengeRoundsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<ChallengeRoundsQuery, TError, TData>({
    queryKey: ["ChallengeRounds", variables],
    queryFn: useFetchData<ChallengeRoundsQuery, ChallengeRoundsQueryVariables>(
      ChallengeRoundsDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteChallengeRoundsQuery = <
  TData = InfiniteData<ChallengeRoundsQuery>,
  TError = unknown,
>(
  variables: ChallengeRoundsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ChallengeRoundsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ChallengeRoundsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    ChallengeRoundsQuery,
    ChallengeRoundsQueryVariables
  >(ChallengeRoundsDocument)
  return useInfiniteQuery<ChallengeRoundsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["ChallengeRounds.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ChallengeOperationalPhaseDocument = new TypedDocumentString(`
    query ChallengeOperationalPhase($orgId: ID!, $challengeId: ID!) {
  challengeOperationalPhase(orgId: $orgId, challengeId: $challengeId)
}
    `)

export const useChallengeOperationalPhaseQuery = <
  TData = ChallengeOperationalPhaseQuery,
  TError = unknown,
>(
  variables: ChallengeOperationalPhaseQueryVariables,
  options?: Omit<
    UseQueryOptions<ChallengeOperationalPhaseQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      ChallengeOperationalPhaseQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<ChallengeOperationalPhaseQuery, TError, TData>({
    queryKey: ["ChallengeOperationalPhase", variables],
    queryFn: useFetchData<
      ChallengeOperationalPhaseQuery,
      ChallengeOperationalPhaseQueryVariables
    >(ChallengeOperationalPhaseDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteChallengeOperationalPhaseQuery = <
  TData = InfiniteData<ChallengeOperationalPhaseQuery>,
  TError = unknown,
>(
  variables: ChallengeOperationalPhaseQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ChallengeOperationalPhaseQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ChallengeOperationalPhaseQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    ChallengeOperationalPhaseQuery,
    ChallengeOperationalPhaseQueryVariables
  >(ChallengeOperationalPhaseDocument)
  return useInfiniteQuery<ChallengeOperationalPhaseQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "ChallengeOperationalPhase.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ChallengeRegistrationConfigurationDocument =
  new TypedDocumentString(`
    query ChallengeRegistrationConfiguration($challengeId: ID!) {
  challengeRegistrationConfiguration(challengeId: $challengeId) {
    challengeId
    form {
      id
      versionNumber
      status
      eligibilityNotice
      activatedAt
      fields {
        key
        label
        type
        required
        options
        maximumLength
      }
    }
    terms {
      id
      versionNumber
      status
      title
      content
      activatedAt
    }
  }
}
    `)

export const useChallengeRegistrationConfigurationQuery = <
  TData = ChallengeRegistrationConfigurationQuery,
  TError = unknown,
>(
  variables: ChallengeRegistrationConfigurationQueryVariables,
  options?: Omit<
    UseQueryOptions<ChallengeRegistrationConfigurationQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      ChallengeRegistrationConfigurationQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<ChallengeRegistrationConfigurationQuery, TError, TData>({
    queryKey: ["ChallengeRegistrationConfiguration", variables],
    queryFn: useFetchData<
      ChallengeRegistrationConfigurationQuery,
      ChallengeRegistrationConfigurationQueryVariables
    >(ChallengeRegistrationConfigurationDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteChallengeRegistrationConfigurationQuery = <
  TData = InfiniteData<ChallengeRegistrationConfigurationQuery>,
  TError = unknown,
>(
  variables: ChallengeRegistrationConfigurationQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<
      ChallengeRegistrationConfigurationQuery,
      TError,
      TData
    >,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ChallengeRegistrationConfigurationQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    ChallengeRegistrationConfigurationQuery,
    ChallengeRegistrationConfigurationQueryVariables
  >(ChallengeRegistrationConfigurationDocument)
  return useInfiniteQuery<
    ChallengeRegistrationConfigurationQuery,
    TError,
    TData
  >(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "ChallengeRegistrationConfiguration.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ChallengePublishReadinessDocument = new TypedDocumentString(`
    query ChallengePublishReadiness($orgId: ID!, $challengeId: ID!) {
  challengePublishReadiness(orgId: $orgId, challengeId: $challengeId) {
    ready
    issues {
      code
      message
      field
    }
  }
}
    `)

export const useChallengePublishReadinessQuery = <
  TData = ChallengePublishReadinessQuery,
  TError = unknown,
>(
  variables: ChallengePublishReadinessQueryVariables,
  options?: Omit<
    UseQueryOptions<ChallengePublishReadinessQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      ChallengePublishReadinessQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<ChallengePublishReadinessQuery, TError, TData>({
    queryKey: ["ChallengePublishReadiness", variables],
    queryFn: useFetchData<
      ChallengePublishReadinessQuery,
      ChallengePublishReadinessQueryVariables
    >(ChallengePublishReadinessDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteChallengePublishReadinessQuery = <
  TData = InfiniteData<ChallengePublishReadinessQuery>,
  TError = unknown,
>(
  variables: ChallengePublishReadinessQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ChallengePublishReadinessQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ChallengePublishReadinessQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    ChallengePublishReadinessQuery,
    ChallengePublishReadinessQueryVariables
  >(ChallengePublishReadinessDocument)
  return useInfiniteQuery<ChallengePublishReadinessQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "ChallengePublishReadiness.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const RegisterForChallengeDocument = new TypedDocumentString(`
    mutation RegisterForChallenge($challengeId: ID!, $termsId: ID!, $formVersionId: ID!, $answers: JSON) {
  registerForChallenge(
    challengeId: $challengeId
    termsId: $termsId
    formVersionId: $formVersionId
    answers: $answers
  ) {
    registrationId
    status
    participantId
  }
}
    `)

export const useRegisterForChallengeMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RegisterForChallengeMutation,
    TError,
    RegisterForChallengeMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RegisterForChallengeMutation,
    TError,
    RegisterForChallengeMutationVariables,
    TContext
  >({
    mutationKey: ["RegisterForChallenge"],
    mutationFn: useFetchData<
      RegisterForChallengeMutation,
      RegisterForChallengeMutationVariables
    >(RegisterForChallengeDocument),
    ...options,
  })
}

export const ConfigureChallengeRegistrationDocument = new TypedDocumentString(`
    mutation ConfigureChallengeRegistration($orgId: ID!, $challengeId: ID!, $fields: [RegistrationFieldInput!]!, $eligibilityNotice: String, $termsTitle: String!, $termsContent: String!) {
  configureChallengeRegistration(
    orgId: $orgId
    challengeId: $challengeId
    fields: $fields
    eligibilityNotice: $eligibilityNotice
    termsTitle: $termsTitle
    termsContent: $termsContent
  ) {
    challengeId
    form {
      id
      versionNumber
      status
      eligibilityNotice
      activatedAt
      fields {
        key
        label
        type
        required
        options
        maximumLength
      }
    }
    terms {
      id
      versionNumber
      status
      title
      content
      activatedAt
    }
  }
}
    `)

export const useConfigureChallengeRegistrationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    ConfigureChallengeRegistrationMutation,
    TError,
    ConfigureChallengeRegistrationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    ConfigureChallengeRegistrationMutation,
    TError,
    ConfigureChallengeRegistrationMutationVariables,
    TContext
  >({
    mutationKey: ["ConfigureChallengeRegistration"],
    mutationFn: useFetchData<
      ConfigureChallengeRegistrationMutation,
      ConfigureChallengeRegistrationMutationVariables
    >(ConfigureChallengeRegistrationDocument),
    ...options,
  })
}

export const CreateChallengeRoundDocument = new TypedDocumentString(`
    mutation CreateChallengeRound($orgId: ID!, $challengeId: ID!, $expectedChallengeVersion: Int!, $reason: String!, $round: ChallengeRoundScheduleInput!) {
  createChallengeRound(
    orgId: $orgId
    challengeId: $challengeId
    expectedChallengeVersion: $expectedChallengeVersion
    reason: $reason
    round: $round
  ) {
    id
    orgId
    challengeId
    sequence
    name
    submissionOpensAt
    submissionClosesAt
    judgingOpensAt
    judgingClosesAt
    plannedResultsAt
    version
  }
}
    `)

export const useCreateChallengeRoundMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    CreateChallengeRoundMutation,
    TError,
    CreateChallengeRoundMutationVariables,
    TContext
  >
) => {
  return useMutation<
    CreateChallengeRoundMutation,
    TError,
    CreateChallengeRoundMutationVariables,
    TContext
  >({
    mutationKey: ["CreateChallengeRound"],
    mutationFn: useFetchData<
      CreateChallengeRoundMutation,
      CreateChallengeRoundMutationVariables
    >(CreateChallengeRoundDocument),
    ...options,
  })
}

export const UpdateChallengeRoundDocument = new TypedDocumentString(`
    mutation UpdateChallengeRound($orgId: ID!, $challengeId: ID!, $roundId: ID!, $expectedChallengeVersion: Int!, $expectedRoundVersion: Int!, $reason: String!, $round: ChallengeRoundScheduleInput!) {
  updateChallengeRound(
    orgId: $orgId
    challengeId: $challengeId
    roundId: $roundId
    expectedChallengeVersion: $expectedChallengeVersion
    expectedRoundVersion: $expectedRoundVersion
    reason: $reason
    round: $round
  ) {
    id
    orgId
    challengeId
    sequence
    name
    submissionOpensAt
    submissionClosesAt
    judgingOpensAt
    judgingClosesAt
    plannedResultsAt
    version
  }
}
    `)

export const useUpdateChallengeRoundMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    UpdateChallengeRoundMutation,
    TError,
    UpdateChallengeRoundMutationVariables,
    TContext
  >
) => {
  return useMutation<
    UpdateChallengeRoundMutation,
    TError,
    UpdateChallengeRoundMutationVariables,
    TContext
  >({
    mutationKey: ["UpdateChallengeRound"],
    mutationFn: useFetchData<
      UpdateChallengeRoundMutation,
      UpdateChallengeRoundMutationVariables
    >(UpdateChallengeRoundDocument),
    ...options,
  })
}

export const DeleteChallengeRoundDocument = new TypedDocumentString(`
    mutation DeleteChallengeRound($orgId: ID!, $challengeId: ID!, $roundId: ID!, $expectedChallengeVersion: Int!, $expectedRoundVersion: Int!, $reason: String!) {
  deleteChallengeRound(
    orgId: $orgId
    challengeId: $challengeId
    roundId: $roundId
    expectedChallengeVersion: $expectedChallengeVersion
    expectedRoundVersion: $expectedRoundVersion
    reason: $reason
  )
}
    `)

export const useDeleteChallengeRoundMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    DeleteChallengeRoundMutation,
    TError,
    DeleteChallengeRoundMutationVariables,
    TContext
  >
) => {
  return useMutation<
    DeleteChallengeRoundMutation,
    TError,
    DeleteChallengeRoundMutationVariables,
    TContext
  >({
    mutationKey: ["DeleteChallengeRound"],
    mutationFn: useFetchData<
      DeleteChallengeRoundMutation,
      DeleteChallengeRoundMutationVariables
    >(DeleteChallengeRoundDocument),
    ...options,
  })
}

export const WithdrawChallengeRegistrationDocument = new TypedDocumentString(`
    mutation WithdrawChallengeRegistration($challengeId: ID!) {
  withdrawChallengeRegistration(challengeId: $challengeId)
}
    `)

export const useWithdrawChallengeRegistrationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    WithdrawChallengeRegistrationMutation,
    TError,
    WithdrawChallengeRegistrationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    WithdrawChallengeRegistrationMutation,
    TError,
    WithdrawChallengeRegistrationMutationVariables,
    TContext
  >({
    mutationKey: ["WithdrawChallengeRegistration"],
    mutationFn: useFetchData<
      WithdrawChallengeRegistrationMutation,
      WithdrawChallengeRegistrationMutationVariables
    >(WithdrawChallengeRegistrationDocument),
    ...options,
  })
}

export const DecideChallengeRegistrationDocument = new TypedDocumentString(`
    mutation DecideChallengeRegistration($orgId: ID!, $registrationId: ID!, $decision: RegistrationStatus!, $reason: String) {
  decideChallengeRegistration(
    orgId: $orgId
    registrationId: $registrationId
    decision: $decision
    reason: $reason
  ) {
    registrationId
    status
    participantId
  }
}
    `)

export const useDecideChallengeRegistrationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    DecideChallengeRegistrationMutation,
    TError,
    DecideChallengeRegistrationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    DecideChallengeRegistrationMutation,
    TError,
    DecideChallengeRegistrationMutationVariables,
    TContext
  >({
    mutationKey: ["DecideChallengeRegistration"],
    mutationFn: useFetchData<
      DecideChallengeRegistrationMutation,
      DecideChallengeRegistrationMutationVariables
    >(DecideChallengeRegistrationDocument),
    ...options,
  })
}

export const AdminRevokeUserSessionsDocument = new TypedDocumentString(`
    mutation AdminRevokeUserSessions($userId: ID!, $reason: String!) {
  adminRevokeUserSessions(userId: $userId, reason: $reason)
}
    `)

export const useAdminRevokeUserSessionsMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    AdminRevokeUserSessionsMutation,
    TError,
    AdminRevokeUserSessionsMutationVariables,
    TContext
  >
) => {
  return useMutation<
    AdminRevokeUserSessionsMutation,
    TError,
    AdminRevokeUserSessionsMutationVariables,
    TContext
  >({
    mutationKey: ["AdminRevokeUserSessions"],
    mutationFn: useFetchData<
      AdminRevokeUserSessionsMutation,
      AdminRevokeUserSessionsMutationVariables
    >(AdminRevokeUserSessionsDocument),
    ...options,
  })
}

export const PseudonymizeUserDocument = new TypedDocumentString(`
    mutation PseudonymizeUser($userId: ID!, $reason: String!) {
  pseudonymizeUser(userId: $userId, reason: $reason)
}
    `)

export const usePseudonymizeUserMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    PseudonymizeUserMutation,
    TError,
    PseudonymizeUserMutationVariables,
    TContext
  >
) => {
  return useMutation<
    PseudonymizeUserMutation,
    TError,
    PseudonymizeUserMutationVariables,
    TContext
  >({
    mutationKey: ["PseudonymizeUser"],
    mutationFn: useFetchData<
      PseudonymizeUserMutation,
      PseudonymizeUserMutationVariables
    >(PseudonymizeUserDocument),
    ...options,
  })
}

export const CloseOrganizationDocument = new TypedDocumentString(`
    mutation CloseOrganization($orgId: ID!, $reason: String!) {
  closeOrganization(orgId: $orgId, reason: $reason) {
    id
    name
    slug
    status
    closedAt
  }
}
    `)

export const useCloseOrganizationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    CloseOrganizationMutation,
    TError,
    CloseOrganizationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    CloseOrganizationMutation,
    TError,
    CloseOrganizationMutationVariables,
    TContext
  >({
    mutationKey: ["CloseOrganization"],
    mutationFn: useFetchData<
      CloseOrganizationMutation,
      CloseOrganizationMutationVariables
    >(CloseOrganizationDocument),
    ...options,
  })
}

export const ChallengeDeadlineChangePreviewDocument = new TypedDocumentString(`
    query ChallengeDeadlineChangePreview($orgId: ID!, $challengeId: ID!, $newDeadline: DateTime!) {
  challengeDeadlineChangePreview(
    orgId: $orgId
    challengeId: $challengeId
    newDeadline: $newDeadline
  ) {
    currentDeadline
    proposedDeadline
    timezone
    deltaMinutes
    currentPhase
    affectedParticipantCount
    affectedDraftSubmissionCount
    finalizedSubmissionCount
    scheduleVersion
    warnings
  }
}
    `)

export const useChallengeDeadlineChangePreviewQuery = <
  TData = ChallengeDeadlineChangePreviewQuery,
  TError = unknown,
>(
  variables: ChallengeDeadlineChangePreviewQueryVariables,
  options?: Omit<
    UseQueryOptions<ChallengeDeadlineChangePreviewQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      ChallengeDeadlineChangePreviewQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<ChallengeDeadlineChangePreviewQuery, TError, TData>({
    queryKey: ["ChallengeDeadlineChangePreview", variables],
    queryFn: useFetchData<
      ChallengeDeadlineChangePreviewQuery,
      ChallengeDeadlineChangePreviewQueryVariables
    >(ChallengeDeadlineChangePreviewDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteChallengeDeadlineChangePreviewQuery = <
  TData = InfiniteData<ChallengeDeadlineChangePreviewQuery>,
  TError = unknown,
>(
  variables: ChallengeDeadlineChangePreviewQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ChallengeDeadlineChangePreviewQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ChallengeDeadlineChangePreviewQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    ChallengeDeadlineChangePreviewQuery,
    ChallengeDeadlineChangePreviewQueryVariables
  >(ChallengeDeadlineChangePreviewDocument)
  return useInfiniteQuery<ChallengeDeadlineChangePreviewQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "ChallengeDeadlineChangePreview.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ChallengeTracksDocument = new TypedDocumentString(`
    query ChallengeTracks($orgId: ID!, $challengeId: ID!) {
  challengeTracks(orgId: $orgId, challengeId: $challengeId) {
    id
    orgId
    challengeId
    name
    description
    createdAt
  }
}
    `)

export const useChallengeTracksQuery = <
  TData = ChallengeTracksQuery,
  TError = unknown,
>(
  variables: ChallengeTracksQueryVariables,
  options?: Omit<
    UseQueryOptions<ChallengeTracksQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<ChallengeTracksQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<ChallengeTracksQuery, TError, TData>({
    queryKey: ["ChallengeTracks", variables],
    queryFn: useFetchData<ChallengeTracksQuery, ChallengeTracksQueryVariables>(
      ChallengeTracksDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteChallengeTracksQuery = <
  TData = InfiniteData<ChallengeTracksQuery>,
  TError = unknown,
>(
  variables: ChallengeTracksQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ChallengeTracksQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ChallengeTracksQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    ChallengeTracksQuery,
    ChallengeTracksQueryVariables
  >(ChallengeTracksDocument)
  return useInfiniteQuery<ChallengeTracksQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["ChallengeTracks.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ExportJobStatusDocument = new TypedDocumentString(`
    query ExportJobStatus($exportId: ID!) {
  exportJobStatus(exportId: $exportId) {
    exportId
    status
    orgId
    challengeId
    errorMessage
    updatedAt
  }
}
    `)

export const useExportJobStatusQuery = <
  TData = ExportJobStatusQuery,
  TError = unknown,
>(
  variables: ExportJobStatusQueryVariables,
  options?: Omit<
    UseQueryOptions<ExportJobStatusQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<ExportJobStatusQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<ExportJobStatusQuery, TError, TData>({
    queryKey: ["ExportJobStatus", variables],
    queryFn: useFetchData<ExportJobStatusQuery, ExportJobStatusQueryVariables>(
      ExportJobStatusDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteExportJobStatusQuery = <
  TData = InfiniteData<ExportJobStatusQuery>,
  TError = unknown,
>(
  variables: ExportJobStatusQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ExportJobStatusQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ExportJobStatusQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    ExportJobStatusQuery,
    ExportJobStatusQueryVariables
  >(ExportJobStatusDocument)
  return useInfiniteQuery<ExportJobStatusQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["ExportJobStatus.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const CreateChallengeTrackDocument = new TypedDocumentString(`
    mutation CreateChallengeTrack($orgId: ID!, $challengeId: ID!, $name: String!, $description: String) {
  createChallengeTrack(
    orgId: $orgId
    challengeId: $challengeId
    name: $name
    description: $description
  ) {
    id
    name
    description
    challengeId
    createdAt
  }
}
    `)

export const useCreateChallengeTrackMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    CreateChallengeTrackMutation,
    TError,
    CreateChallengeTrackMutationVariables,
    TContext
  >
) => {
  return useMutation<
    CreateChallengeTrackMutation,
    TError,
    CreateChallengeTrackMutationVariables,
    TContext
  >({
    mutationKey: ["CreateChallengeTrack"],
    mutationFn: useFetchData<
      CreateChallengeTrackMutation,
      CreateChallengeTrackMutationVariables
    >(CreateChallengeTrackDocument),
    ...options,
  })
}

export const UpdateChallengeTrackDocument = new TypedDocumentString(`
    mutation UpdateChallengeTrack($orgId: ID!, $trackId: ID!, $name: String, $description: String) {
  updateChallengeTrack(
    orgId: $orgId
    trackId: $trackId
    name: $name
    description: $description
  ) {
    id
    name
    description
  }
}
    `)

export const useUpdateChallengeTrackMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    UpdateChallengeTrackMutation,
    TError,
    UpdateChallengeTrackMutationVariables,
    TContext
  >
) => {
  return useMutation<
    UpdateChallengeTrackMutation,
    TError,
    UpdateChallengeTrackMutationVariables,
    TContext
  >({
    mutationKey: ["UpdateChallengeTrack"],
    mutationFn: useFetchData<
      UpdateChallengeTrackMutation,
      UpdateChallengeTrackMutationVariables
    >(UpdateChallengeTrackDocument),
    ...options,
  })
}

export const DeleteChallengeTrackDocument = new TypedDocumentString(`
    mutation DeleteChallengeTrack($orgId: ID!, $trackId: ID!) {
  deleteChallengeTrack(orgId: $orgId, trackId: $trackId)
}
    `)

export const useDeleteChallengeTrackMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    DeleteChallengeTrackMutation,
    TError,
    DeleteChallengeTrackMutationVariables,
    TContext
  >
) => {
  return useMutation<
    DeleteChallengeTrackMutation,
    TError,
    DeleteChallengeTrackMutationVariables,
    TContext
  >({
    mutationKey: ["DeleteChallengeTrack"],
    mutationFn: useFetchData<
      DeleteChallengeTrackMutation,
      DeleteChallengeTrackMutationVariables
    >(DeleteChallengeTrackDocument),
    ...options,
  })
}

export const UpdateSubmissionDocument = new TypedDocumentString(`
    mutation UpdateSubmission($orgId: ID!, $submissionId: ID!, $title: String, $summary: String, $techStack: [String!], $repoUrl: String, $deckUrl: String, $demoVideoUrl: String, $trackId: ID, $adminOverride: Boolean) {
  updateSubmission(
    orgId: $orgId
    submissionId: $submissionId
    title: $title
    summary: $summary
    techStack: $techStack
    repoUrl: $repoUrl
    deckUrl: $deckUrl
    demoVideoUrl: $demoVideoUrl
    trackId: $trackId
    adminOverride: $adminOverride
  ) {
    id
    title
    summary
    techStack
    repoUrl
    deckUrl
    demoVideoUrl
    trackId
    locked
  }
}
    `)

export const useUpdateSubmissionMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    UpdateSubmissionMutation,
    TError,
    UpdateSubmissionMutationVariables,
    TContext
  >
) => {
  return useMutation<
    UpdateSubmissionMutation,
    TError,
    UpdateSubmissionMutationVariables,
    TContext
  >({
    mutationKey: ["UpdateSubmission"],
    mutationFn: useFetchData<
      UpdateSubmissionMutation,
      UpdateSubmissionMutationVariables
    >(UpdateSubmissionDocument),
    ...options,
  })
}

export const UpdateAnnouncementDocument = new TypedDocumentString(`
    mutation UpdateAnnouncement($orgId: ID!, $announcementId: ID!, $title: String, $body: String) {
  updateAnnouncement(
    orgId: $orgId
    announcementId: $announcementId
    title: $title
    body: $body
  ) {
    id
    title
    body
    createdAt
  }
}
    `)

export const useUpdateAnnouncementMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    UpdateAnnouncementMutation,
    TError,
    UpdateAnnouncementMutationVariables,
    TContext
  >
) => {
  return useMutation<
    UpdateAnnouncementMutation,
    TError,
    UpdateAnnouncementMutationVariables,
    TContext
  >({
    mutationKey: ["UpdateAnnouncement"],
    mutationFn: useFetchData<
      UpdateAnnouncementMutation,
      UpdateAnnouncementMutationVariables
    >(UpdateAnnouncementDocument),
    ...options,
  })
}

export const DeleteAnnouncementDocument = new TypedDocumentString(`
    mutation DeleteAnnouncement($orgId: ID!, $announcementId: ID!) {
  deleteAnnouncement(orgId: $orgId, announcementId: $announcementId)
}
    `)

export const useDeleteAnnouncementMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    DeleteAnnouncementMutation,
    TError,
    DeleteAnnouncementMutationVariables,
    TContext
  >
) => {
  return useMutation<
    DeleteAnnouncementMutation,
    TError,
    DeleteAnnouncementMutationVariables,
    TContext
  >({
    mutationKey: ["DeleteAnnouncement"],
    mutationFn: useFetchData<
      DeleteAnnouncementMutation,
      DeleteAnnouncementMutationVariables
    >(DeleteAnnouncementDocument),
    ...options,
  })
}

export const RemoveTeamMemberDocument = new TypedDocumentString(`
    mutation RemoveTeamMember($orgId: ID!, $teamId: ID!, $userId: ID!) {
  removeTeamMember(orgId: $orgId, teamId: $teamId, userId: $userId)
}
    `)

export const useRemoveTeamMemberMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RemoveTeamMemberMutation,
    TError,
    RemoveTeamMemberMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RemoveTeamMemberMutation,
    TError,
    RemoveTeamMemberMutationVariables,
    TContext
  >({
    mutationKey: ["RemoveTeamMember"],
    mutationFn: useFetchData<
      RemoveTeamMemberMutation,
      RemoveTeamMemberMutationVariables
    >(RemoveTeamMemberDocument),
    ...options,
  })
}

export const ExportPostEventDataDocument = new TypedDocumentString(`
    mutation ExportPostEventData($orgId: ID!, $challengeId: ID) {
  exportPostEventData(orgId: $orgId, challengeId: $challengeId) {
    exportId
    status
    orgId
    challengeId
    errorMessage
    updatedAt
  }
}
    `)

export const useExportPostEventDataMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    ExportPostEventDataMutation,
    TError,
    ExportPostEventDataMutationVariables,
    TContext
  >
) => {
  return useMutation<
    ExportPostEventDataMutation,
    TError,
    ExportPostEventDataMutationVariables,
    TContext
  >({
    mutationKey: ["ExportPostEventData"],
    mutationFn: useFetchData<
      ExportPostEventDataMutation,
      ExportPostEventDataMutationVariables
    >(ExportPostEventDataDocument),
    ...options,
  })
}

export const TeamsForChallengeDocument = new TypedDocumentString(`
    query TeamsForChallenge($orgId: ID!, $challengeId: ID!, $after: String, $first: Int) {
  teamsForChallenge(
    orgId: $orgId
    challengeId: $challengeId
    after: $after
    first: $first
  ) {
    edges {
      cursor
      node {
        id
        orgId
        challengeId
        name
        slug
        description
        publicVisible
        maxMembers
        leadParticipantId
        status
        rosterLocked
        version
        roundId
        trackId
        createdAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    `)

export const useTeamsForChallengeQuery = <
  TData = TeamsForChallengeQuery,
  TError = unknown,
>(
  variables: TeamsForChallengeQueryVariables,
  options?: Omit<
    UseQueryOptions<TeamsForChallengeQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      TeamsForChallengeQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<TeamsForChallengeQuery, TError, TData>({
    queryKey: ["TeamsForChallenge", variables],
    queryFn: useFetchData<
      TeamsForChallengeQuery,
      TeamsForChallengeQueryVariables
    >(TeamsForChallengeDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteTeamsForChallengeQuery = <
  TData = InfiniteData<TeamsForChallengeQuery>,
  TError = unknown,
>(
  variables: TeamsForChallengeQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<TeamsForChallengeQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      TeamsForChallengeQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    TeamsForChallengeQuery,
    TeamsForChallengeQueryVariables
  >(TeamsForChallengeDocument)
  return useInfiniteQuery<TeamsForChallengeQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["TeamsForChallenge.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const SubmissionsForChallengeDocument = new TypedDocumentString(`
    query SubmissionsForChallenge($orgId: ID!, $challengeId: ID!, $after: String, $first: Int) {
  submissionsForChallenge(
    orgId: $orgId
    challengeId: $challengeId
    after: $after
    first: $first
  ) {
    edges {
      cursor
      node {
        id
        orgId
        challengeId
        teamId
        trackId
        title
        summary
        techStack
        repoUrl
        deckUrl
        demoVideoUrl
        status
        version
        currentRevisionNumber
        locked
        submittedAt
        createdAt
        track {
          id
          name
        }
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    `)

export const useSubmissionsForChallengeQuery = <
  TData = SubmissionsForChallengeQuery,
  TError = unknown,
>(
  variables: SubmissionsForChallengeQueryVariables,
  options?: Omit<
    UseQueryOptions<SubmissionsForChallengeQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      SubmissionsForChallengeQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<SubmissionsForChallengeQuery, TError, TData>({
    queryKey: ["SubmissionsForChallenge", variables],
    queryFn: useFetchData<
      SubmissionsForChallengeQuery,
      SubmissionsForChallengeQueryVariables
    >(SubmissionsForChallengeDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteSubmissionsForChallengeQuery = <
  TData = InfiniteData<SubmissionsForChallengeQuery>,
  TError = unknown,
>(
  variables: SubmissionsForChallengeQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<SubmissionsForChallengeQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      SubmissionsForChallengeQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    SubmissionsForChallengeQuery,
    SubmissionsForChallengeQueryVariables
  >(SubmissionsForChallengeDocument)
  return useInfiniteQuery<SubmissionsForChallengeQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "SubmissionsForChallenge.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const LeaderboardDocument = new TypedDocumentString(`
    query Leaderboard($orgId: ID!, $challengeId: ID!) {
  leaderboard(orgId: $orgId, challengeId: $challengeId) {
    submissionId
    totalScore
    rank
  }
}
    `)

export const useLeaderboardQuery = <TData = LeaderboardQuery, TError = unknown>(
  variables: LeaderboardQueryVariables,
  options?: Omit<
    UseQueryOptions<LeaderboardQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<LeaderboardQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<LeaderboardQuery, TError, TData>({
    queryKey: ["Leaderboard", variables],
    queryFn: useFetchData<LeaderboardQuery, LeaderboardQueryVariables>(
      LeaderboardDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteLeaderboardQuery = <
  TData = InfiniteData<LeaderboardQuery>,
  TError = unknown,
>(
  variables: LeaderboardQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<LeaderboardQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      LeaderboardQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<LeaderboardQuery, LeaderboardQueryVariables>(
    LeaderboardDocument
  )
  return useInfiniteQuery<LeaderboardQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["Leaderboard.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const AnnouncementsDocument = new TypedDocumentString(`
    query Announcements($orgId: ID!, $challengeId: ID, $after: String, $first: Int) {
  announcements(
    orgId: $orgId
    challengeId: $challengeId
    after: $after
    first: $first
  ) {
    edges {
      cursor
      node {
        id
        orgId
        challengeId
        authorId
        title
        body
        createdAt
        author {
          id
          displayName
          avatarUrl
        }
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    `)

export const useAnnouncementsQuery = <
  TData = AnnouncementsQuery,
  TError = unknown,
>(
  variables: AnnouncementsQueryVariables,
  options?: Omit<
    UseQueryOptions<AnnouncementsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<AnnouncementsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<AnnouncementsQuery, TError, TData>({
    queryKey: ["Announcements", variables],
    queryFn: useFetchData<AnnouncementsQuery, AnnouncementsQueryVariables>(
      AnnouncementsDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteAnnouncementsQuery = <
  TData = InfiniteData<AnnouncementsQuery>,
  TError = unknown,
>(
  variables: AnnouncementsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<AnnouncementsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      AnnouncementsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<AnnouncementsQuery, AnnouncementsQueryVariables>(
    AnnouncementsDocument
  )
  return useInfiniteQuery<AnnouncementsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["Announcements.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const MySupportTicketsDocument = new TypedDocumentString(`
    query MySupportTickets($after: String, $first: Int) {
  mySupportTickets(after: $after, first: $first) {
    edges {
      cursor
      node {
        id
        type
        title
        description
        status
        createdAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
    `)

export const useMySupportTicketsQuery = <
  TData = MySupportTicketsQuery,
  TError = unknown,
>(
  variables?: MySupportTicketsQueryVariables,
  options?: Omit<
    UseQueryOptions<MySupportTicketsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<MySupportTicketsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<MySupportTicketsQuery, TError, TData>({
    queryKey:
      variables === undefined
        ? ["MySupportTickets"]
        : ["MySupportTickets", variables],
    queryFn: useFetchData<
      MySupportTicketsQuery,
      MySupportTicketsQueryVariables
    >(MySupportTicketsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteMySupportTicketsQuery = <
  TData = InfiniteData<MySupportTicketsQuery>,
  TError = unknown,
>(
  variables: MySupportTicketsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<MySupportTicketsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      MySupportTicketsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    MySupportTicketsQuery,
    MySupportTicketsQueryVariables
  >(MySupportTicketsDocument)
  return useInfiniteQuery<MySupportTicketsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey:
          (optionsQueryKey ?? variables === undefined)
            ? ["MySupportTickets.infinite"]
            : ["MySupportTickets.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const OrgDashboardDocument = new TypedDocumentString(`
    query OrgDashboard($orgId: ID!) {
  orgDashboard(orgId: $orgId) {
    memberCount
    challengeCount
    submissionCount
    teamCount
    engagementScore
    computedAt
    source
  }
}
    `)

export const useOrgDashboardQuery = <
  TData = OrgDashboardQuery,
  TError = unknown,
>(
  variables: OrgDashboardQueryVariables,
  options?: Omit<
    UseQueryOptions<OrgDashboardQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<OrgDashboardQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<OrgDashboardQuery, TError, TData>({
    queryKey: ["OrgDashboard", variables],
    queryFn: useFetchData<OrgDashboardQuery, OrgDashboardQueryVariables>(
      OrgDashboardDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteOrgDashboardQuery = <
  TData = InfiniteData<OrgDashboardQuery>,
  TError = unknown,
>(
  variables: OrgDashboardQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<OrgDashboardQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      OrgDashboardQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<OrgDashboardQuery, OrgDashboardQueryVariables>(
    OrgDashboardDocument
  )
  return useInfiniteQuery<OrgDashboardQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["OrgDashboard.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const TeamInvitationsDocument = new TypedDocumentString(`
    query TeamInvitations($orgId: ID!, $teamId: ID!) {
  teamInvitations(orgId: $orgId, teamId: $teamId) {
    id
    orgId
    teamId
    invitedUserId
    invitedEmail
    status
    expiresAt
    acceptedAt
    revokedAt
    createdAt
  }
}
    `)

export const useTeamInvitationsQuery = <
  TData = TeamInvitationsQuery,
  TError = unknown,
>(
  variables: TeamInvitationsQueryVariables,
  options?: Omit<
    UseQueryOptions<TeamInvitationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<TeamInvitationsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<TeamInvitationsQuery, TError, TData>({
    queryKey: ["TeamInvitations", variables],
    queryFn: useFetchData<TeamInvitationsQuery, TeamInvitationsQueryVariables>(
      TeamInvitationsDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteTeamInvitationsQuery = <
  TData = InfiniteData<TeamInvitationsQuery>,
  TError = unknown,
>(
  variables: TeamInvitationsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<TeamInvitationsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      TeamInvitationsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    TeamInvitationsQuery,
    TeamInvitationsQueryVariables
  >(TeamInvitationsDocument)
  return useInfiniteQuery<TeamInvitationsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["TeamInvitations.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const TeamJoinRequestsDocument = new TypedDocumentString(`
    query TeamJoinRequests($orgId: ID!, $teamId: ID!) {
  teamJoinRequests(orgId: $orgId, teamId: $teamId) {
    id
    orgId
    teamId
    participantId
    status
    message
    decidedAt
    decidedByUserId
    createdAt
  }
}
    `)

export const useTeamJoinRequestsQuery = <
  TData = TeamJoinRequestsQuery,
  TError = unknown,
>(
  variables: TeamJoinRequestsQueryVariables,
  options?: Omit<
    UseQueryOptions<TeamJoinRequestsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<TeamJoinRequestsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<TeamJoinRequestsQuery, TError, TData>({
    queryKey: ["TeamJoinRequests", variables],
    queryFn: useFetchData<
      TeamJoinRequestsQuery,
      TeamJoinRequestsQueryVariables
    >(TeamJoinRequestsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteTeamJoinRequestsQuery = <
  TData = InfiniteData<TeamJoinRequestsQuery>,
  TError = unknown,
>(
  variables: TeamJoinRequestsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<TeamJoinRequestsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      TeamJoinRequestsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    TeamJoinRequestsQuery,
    TeamJoinRequestsQueryVariables
  >(TeamJoinRequestsDocument)
  return useInfiniteQuery<TeamJoinRequestsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["TeamJoinRequests.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const TeamRosterDocument = new TypedDocumentString(`
    query TeamRoster($orgId: ID!, $teamId: ID!) {
  teamRoster(orgId: $orgId, teamId: $teamId) {
    id
    participantId
    userId
    role
    status
    version
    joinedAt
  }
}
    `)

export const useTeamRosterQuery = <TData = TeamRosterQuery, TError = unknown>(
  variables: TeamRosterQueryVariables,
  options?: Omit<
    UseQueryOptions<TeamRosterQuery, TError, TData>,
    "queryKey"
  > & { queryKey?: UseQueryOptions<TeamRosterQuery, TError, TData>["queryKey"] }
) => {
  return useQuery<TeamRosterQuery, TError, TData>({
    queryKey: ["TeamRoster", variables],
    queryFn: useFetchData<TeamRosterQuery, TeamRosterQueryVariables>(
      TeamRosterDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteTeamRosterQuery = <
  TData = InfiniteData<TeamRosterQuery>,
  TError = unknown,
>(
  variables: TeamRosterQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<TeamRosterQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      TeamRosterQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<TeamRosterQuery, TeamRosterQueryVariables>(
    TeamRosterDocument
  )
  return useInfiniteQuery<TeamRosterQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["TeamRoster.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const TeamSubmissionDocument = new TypedDocumentString(`
    query TeamSubmission($orgId: ID!, $teamId: ID!) {
  teamSubmission(orgId: $orgId, teamId: $teamId) {
    id
    orgId
    challengeId
    teamId
    trackId
    title
    summary
    techStack
    repoUrl
    deckUrl
    demoVideoUrl
    status
    version
    currentRevisionNumber
    locked
    submittedAt
    createdAt
  }
}
    `)

export const useTeamSubmissionQuery = <
  TData = TeamSubmissionQuery,
  TError = unknown,
>(
  variables: TeamSubmissionQueryVariables,
  options?: Omit<
    UseQueryOptions<TeamSubmissionQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<TeamSubmissionQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<TeamSubmissionQuery, TError, TData>({
    queryKey: ["TeamSubmission", variables],
    queryFn: useFetchData<TeamSubmissionQuery, TeamSubmissionQueryVariables>(
      TeamSubmissionDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteTeamSubmissionQuery = <
  TData = InfiniteData<TeamSubmissionQuery>,
  TError = unknown,
>(
  variables: TeamSubmissionQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<TeamSubmissionQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      TeamSubmissionQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<TeamSubmissionQuery, TeamSubmissionQueryVariables>(
    TeamSubmissionDocument
  )
  return useInfiniteQuery<TeamSubmissionQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["TeamSubmission.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const CreateTeamDocument = new TypedDocumentString(`
    mutation CreateTeam($orgId: ID!, $challengeId: ID!, $name: String!) {
  createTeam(orgId: $orgId, challengeId: $challengeId, name: $name) {
    team {
      id
      orgId
      challengeId
      name
      slug
      description
      publicVisible
      maxMembers
      leadParticipantId
      status
      rosterLocked
      version
      roundId
      trackId
      createdAt
    }
  }
}
    `)

export const useCreateTeamMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    CreateTeamMutation,
    TError,
    CreateTeamMutationVariables,
    TContext
  >
) => {
  return useMutation<
    CreateTeamMutation,
    TError,
    CreateTeamMutationVariables,
    TContext
  >({
    mutationKey: ["CreateTeam"],
    mutationFn: useFetchData<CreateTeamMutation, CreateTeamMutationVariables>(
      CreateTeamDocument
    ),
    ...options,
  })
}

export const TransferTeamLeadDocument = new TypedDocumentString(`
    mutation TransferTeamLead($orgId: ID!, $teamId: ID!, $targetUserId: ID!) {
  transferTeamLead(orgId: $orgId, teamId: $teamId, targetUserId: $targetUserId)
}
    `)

export const useTransferTeamLeadMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    TransferTeamLeadMutation,
    TError,
    TransferTeamLeadMutationVariables,
    TContext
  >
) => {
  return useMutation<
    TransferTeamLeadMutation,
    TError,
    TransferTeamLeadMutationVariables,
    TContext
  >({
    mutationKey: ["TransferTeamLead"],
    mutationFn: useFetchData<
      TransferTeamLeadMutation,
      TransferTeamLeadMutationVariables
    >(TransferTeamLeadDocument),
    ...options,
  })
}

export const CreateTeamInvitationDocument = new TypedDocumentString(`
    mutation CreateTeamInvitation($orgId: ID!, $teamId: ID!, $invitedUserId: ID, $invitedEmail: String, $expiresInHours: Int) {
  createTeamInvitation(
    orgId: $orgId
    teamId: $teamId
    invitedUserId: $invitedUserId
    invitedEmail: $invitedEmail
    expiresInHours: $expiresInHours
  ) {
    inviteToken
    invitation {
      id
      orgId
      teamId
      invitedUserId
      invitedEmail
      status
      expiresAt
      createdAt
    }
  }
}
    `)

export const useCreateTeamInvitationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    CreateTeamInvitationMutation,
    TError,
    CreateTeamInvitationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    CreateTeamInvitationMutation,
    TError,
    CreateTeamInvitationMutationVariables,
    TContext
  >({
    mutationKey: ["CreateTeamInvitation"],
    mutationFn: useFetchData<
      CreateTeamInvitationMutation,
      CreateTeamInvitationMutationVariables
    >(CreateTeamInvitationDocument),
    ...options,
  })
}

export const RespondToTeamInvitationDocument = new TypedDocumentString(`
    mutation RespondToTeamInvitation($invitationId: ID!, $inviteToken: String!, $response: String!) {
  respondToTeamInvitation(
    invitationId: $invitationId
    inviteToken: $inviteToken
    response: $response
  ) {
    id
    orgId
    challengeId
    name
    maxMembers
  }
}
    `)

export const useRespondToTeamInvitationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RespondToTeamInvitationMutation,
    TError,
    RespondToTeamInvitationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RespondToTeamInvitationMutation,
    TError,
    RespondToTeamInvitationMutationVariables,
    TContext
  >({
    mutationKey: ["RespondToTeamInvitation"],
    mutationFn: useFetchData<
      RespondToTeamInvitationMutation,
      RespondToTeamInvitationMutationVariables
    >(RespondToTeamInvitationDocument),
    ...options,
  })
}

export const MyScorecardsDocument = new TypedDocumentString(`
    query MyScorecards($orgId: ID!, $challengeId: ID!) {
  myScorecards(orgId: $orgId, challengeId: $challengeId) {
    id
    orgId
    assignmentId
    submissionId
    rubricId
    judgeUserId
    status
    overallComment
    submittedAt
    reopenedAt
    version
    updatedAt
    criterionScores {
      id
      criterionId
      score
      comment
      version
      updatedAt
    }
  }
}
    `)

export const useMyScorecardsQuery = <
  TData = MyScorecardsQuery,
  TError = unknown,
>(
  variables: MyScorecardsQueryVariables,
  options?: Omit<
    UseQueryOptions<MyScorecardsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<MyScorecardsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<MyScorecardsQuery, TError, TData>({
    queryKey: ["MyScorecards", variables],
    queryFn: useFetchData<MyScorecardsQuery, MyScorecardsQueryVariables>(
      MyScorecardsDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteMyScorecardsQuery = <
  TData = InfiniteData<MyScorecardsQuery>,
  TError = unknown,
>(
  variables: MyScorecardsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<MyScorecardsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      MyScorecardsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<MyScorecardsQuery, MyScorecardsQueryVariables>(
    MyScorecardsDocument
  )
  return useInfiniteQuery<MyScorecardsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["MyScorecards.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ChallengeScorecardsDocument = new TypedDocumentString(`
    query ChallengeScorecards($orgId: ID!, $challengeId: ID!, $submissionId: ID) {
  challengeScorecards(
    orgId: $orgId
    challengeId: $challengeId
    submissionId: $submissionId
  ) {
    id
    orgId
    assignmentId
    submissionId
    rubricId
    judgeUserId
    status
    overallComment
    submittedAt
    reopenedAt
    version
    updatedAt
    criterionScores {
      id
      criterionId
      score
      comment
      version
      updatedAt
    }
  }
}
    `)

export const useChallengeScorecardsQuery = <
  TData = ChallengeScorecardsQuery,
  TError = unknown,
>(
  variables: ChallengeScorecardsQueryVariables,
  options?: Omit<
    UseQueryOptions<ChallengeScorecardsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      ChallengeScorecardsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<ChallengeScorecardsQuery, TError, TData>({
    queryKey: ["ChallengeScorecards", variables],
    queryFn: useFetchData<
      ChallengeScorecardsQuery,
      ChallengeScorecardsQueryVariables
    >(ChallengeScorecardsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteChallengeScorecardsQuery = <
  TData = InfiniteData<ChallengeScorecardsQuery>,
  TError = unknown,
>(
  variables: ChallengeScorecardsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ChallengeScorecardsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ChallengeScorecardsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    ChallengeScorecardsQuery,
    ChallengeScorecardsQueryVariables
  >(ChallengeScorecardsDocument)
  return useInfiniteQuery<ChallengeScorecardsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "ChallengeScorecards.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const RevokeTeamInvitationDocument = new TypedDocumentString(`
    mutation RevokeTeamInvitation($orgId: ID!, $invitationId: ID!) {
  revokeTeamInvitation(orgId: $orgId, invitationId: $invitationId)
}
    `)

export const useRevokeTeamInvitationMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RevokeTeamInvitationMutation,
    TError,
    RevokeTeamInvitationMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RevokeTeamInvitationMutation,
    TError,
    RevokeTeamInvitationMutationVariables,
    TContext
  >({
    mutationKey: ["RevokeTeamInvitation"],
    mutationFn: useFetchData<
      RevokeTeamInvitationMutation,
      RevokeTeamInvitationMutationVariables
    >(RevokeTeamInvitationDocument),
    ...options,
  })
}

export const RequestToJoinTeamDocument = new TypedDocumentString(`
    mutation RequestToJoinTeam($orgId: ID!, $teamId: ID!, $message: String) {
  requestToJoinTeam(orgId: $orgId, teamId: $teamId, message: $message) {
    alreadyPending
    request {
      id
      teamId
      participantId
      status
      message
      createdAt
    }
  }
}
    `)

export const useRequestToJoinTeamMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    RequestToJoinTeamMutation,
    TError,
    RequestToJoinTeamMutationVariables,
    TContext
  >
) => {
  return useMutation<
    RequestToJoinTeamMutation,
    TError,
    RequestToJoinTeamMutationVariables,
    TContext
  >({
    mutationKey: ["RequestToJoinTeam"],
    mutationFn: useFetchData<
      RequestToJoinTeamMutation,
      RequestToJoinTeamMutationVariables
    >(RequestToJoinTeamDocument),
    ...options,
  })
}

export const DecideTeamJoinRequestDocument = new TypedDocumentString(`
    mutation DecideTeamJoinRequest($orgId: ID!, $requestId: ID!, $decision: String!) {
  decideTeamJoinRequest(orgId: $orgId, requestId: $requestId, decision: $decision) {
    id
    teamId
    participantId
    status
    decidedAt
    decidedByUserId
  }
}
    `)

export const useDecideTeamJoinRequestMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    DecideTeamJoinRequestMutation,
    TError,
    DecideTeamJoinRequestMutationVariables,
    TContext
  >
) => {
  return useMutation<
    DecideTeamJoinRequestMutation,
    TError,
    DecideTeamJoinRequestMutationVariables,
    TContext
  >({
    mutationKey: ["DecideTeamJoinRequest"],
    mutationFn: useFetchData<
      DecideTeamJoinRequestMutation,
      DecideTeamJoinRequestMutationVariables
    >(DecideTeamJoinRequestDocument),
    ...options,
  })
}

export const WithdrawTeamJoinRequestDocument = new TypedDocumentString(`
    mutation WithdrawTeamJoinRequest($orgId: ID!, $requestId: ID!) {
  withdrawTeamJoinRequest(orgId: $orgId, requestId: $requestId)
}
    `)

export const useWithdrawTeamJoinRequestMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    WithdrawTeamJoinRequestMutation,
    TError,
    WithdrawTeamJoinRequestMutationVariables,
    TContext
  >
) => {
  return useMutation<
    WithdrawTeamJoinRequestMutation,
    TError,
    WithdrawTeamJoinRequestMutationVariables,
    TContext
  >({
    mutationKey: ["WithdrawTeamJoinRequest"],
    mutationFn: useFetchData<
      WithdrawTeamJoinRequestMutation,
      WithdrawTeamJoinRequestMutationVariables
    >(WithdrawTeamJoinRequestDocument),
    ...options,
  })
}

export const LeaveTeamDocument = new TypedDocumentString(`
    mutation LeaveTeam($orgId: ID!, $teamId: ID!) {
  leaveTeam(orgId: $orgId, teamId: $teamId)
}
    `)

export const useLeaveTeamMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    LeaveTeamMutation,
    TError,
    LeaveTeamMutationVariables,
    TContext
  >
) => {
  return useMutation<
    LeaveTeamMutation,
    TError,
    LeaveTeamMutationVariables,
    TContext
  >({
    mutationKey: ["LeaveTeam"],
    mutationFn: useFetchData<LeaveTeamMutation, LeaveTeamMutationVariables>(
      LeaveTeamDocument
    ),
    ...options,
  })
}

export const SetTeamRosterLockDocument = new TypedDocumentString(`
    mutation SetTeamRosterLock($orgId: ID!, $teamId: ID!, $locked: Boolean!, $expectedVersion: Int!, $reason: String!) {
  setTeamRosterLock(
    orgId: $orgId
    teamId: $teamId
    locked: $locked
    expectedVersion: $expectedVersion
    reason: $reason
  ) {
    id
    orgId
    challengeId
    name
    leadParticipantId
    status
    rosterLocked
    version
  }
}
    `)

export const useSetTeamRosterLockMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    SetTeamRosterLockMutation,
    TError,
    SetTeamRosterLockMutationVariables,
    TContext
  >
) => {
  return useMutation<
    SetTeamRosterLockMutation,
    TError,
    SetTeamRosterLockMutationVariables,
    TContext
  >({
    mutationKey: ["SetTeamRosterLock"],
    mutationFn: useFetchData<
      SetTeamRosterLockMutation,
      SetTeamRosterLockMutationVariables
    >(SetTeamRosterLockDocument),
    ...options,
  })
}

export const CreateSubmissionDocument = new TypedDocumentString(`
    mutation CreateSubmission($orgId: ID!, $teamId: ID!, $title: String!, $summary: String, $techStack: [String!], $repoUrl: String, $deckUrl: String, $demoVideoUrl: String, $trackId: ID) {
  createSubmission(
    orgId: $orgId
    teamId: $teamId
    title: $title
    summary: $summary
    techStack: $techStack
    repoUrl: $repoUrl
    deckUrl: $deckUrl
    demoVideoUrl: $demoVideoUrl
    trackId: $trackId
  ) {
    id
    teamId
    trackId
    title
    summary
    techStack
    repoUrl
    deckUrl
    demoVideoUrl
    locked
    createdAt
  }
}
    `)

export const useCreateSubmissionMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    CreateSubmissionMutation,
    TError,
    CreateSubmissionMutationVariables,
    TContext
  >
) => {
  return useMutation<
    CreateSubmissionMutation,
    TError,
    CreateSubmissionMutationVariables,
    TContext
  >({
    mutationKey: ["CreateSubmission"],
    mutationFn: useFetchData<
      CreateSubmissionMutation,
      CreateSubmissionMutationVariables
    >(CreateSubmissionDocument),
    ...options,
  })
}

export const SubmitScoreDocument = new TypedDocumentString(`
    mutation SubmitScore($orgId: ID!, $submissionId: ID!, $criterionId: ID!, $value: Float!, $comment: String) {
  submitScore(
    orgId: $orgId
    submissionId: $submissionId
    criterionId: $criterionId
    value: $value
    comment: $comment
  )
}
    `)

export const useSubmitScoreMutation = <TError = unknown, TContext = unknown>(
  options?: UseMutationOptions<
    SubmitScoreMutation,
    TError,
    SubmitScoreMutationVariables,
    TContext
  >
) => {
  return useMutation<
    SubmitScoreMutation,
    TError,
    SubmitScoreMutationVariables,
    TContext
  >({
    mutationKey: ["SubmitScore"],
    mutationFn: useFetchData<SubmitScoreMutation, SubmitScoreMutationVariables>(
      SubmitScoreDocument
    ),
    ...options,
  })
}

export const SubmitScorecardDocument = new TypedDocumentString(`
    mutation SubmitScorecard($orgId: ID!, $submissionId: ID!, $overallComment: String) {
  submitScorecard(
    orgId: $orgId
    submissionId: $submissionId
    overallComment: $overallComment
  )
}
    `)

export const useSubmitScorecardMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    SubmitScorecardMutation,
    TError,
    SubmitScorecardMutationVariables,
    TContext
  >
) => {
  return useMutation<
    SubmitScorecardMutation,
    TError,
    SubmitScorecardMutationVariables,
    TContext
  >({
    mutationKey: ["SubmitScorecard"],
    mutationFn: useFetchData<
      SubmitScorecardMutation,
      SubmitScorecardMutationVariables
    >(SubmitScorecardDocument),
    ...options,
  })
}

export const DeclareJudgeConflictDocument = new TypedDocumentString(`
    mutation DeclareJudgeConflict($orgId: ID!, $challengeId: ID!, $submissionId: ID, $reason: String!) {
  declareJudgeConflict(
    orgId: $orgId
    challengeId: $challengeId
    submissionId: $submissionId
    reason: $reason
  )
}
    `)

export const useDeclareJudgeConflictMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    DeclareJudgeConflictMutation,
    TError,
    DeclareJudgeConflictMutationVariables,
    TContext
  >
) => {
  return useMutation<
    DeclareJudgeConflictMutation,
    TError,
    DeclareJudgeConflictMutationVariables,
    TContext
  >({
    mutationKey: ["DeclareJudgeConflict"],
    mutationFn: useFetchData<
      DeclareJudgeConflictMutation,
      DeclareJudgeConflictMutationVariables
    >(DeclareJudgeConflictDocument),
    ...options,
  })
}

export const ConfirmJudgeNoConflictDocument = new TypedDocumentString(`
    mutation ConfirmJudgeNoConflict($orgId: ID!, $challengeId: ID!, $submissionId: ID) {
  confirmJudgeNoConflict(
    orgId: $orgId
    challengeId: $challengeId
    submissionId: $submissionId
  )
}
    `)

export const useConfirmJudgeNoConflictMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    ConfirmJudgeNoConflictMutation,
    TError,
    ConfirmJudgeNoConflictMutationVariables,
    TContext
  >
) => {
  return useMutation<
    ConfirmJudgeNoConflictMutation,
    TError,
    ConfirmJudgeNoConflictMutationVariables,
    TContext
  >({
    mutationKey: ["ConfirmJudgeNoConflict"],
    mutationFn: useFetchData<
      ConfirmJudgeNoConflictMutation,
      ConfirmJudgeNoConflictMutationVariables
    >(ConfirmJudgeNoConflictDocument),
    ...options,
  })
}

export const CreateAnnouncementDocument = new TypedDocumentString(`
    mutation CreateAnnouncement($orgId: ID!, $challengeId: ID, $title: String!, $body: String!) {
  createAnnouncement(
    orgId: $orgId
    challengeId: $challengeId
    title: $title
    body: $body
  ) {
    id
    title
    body
    challengeId
    createdAt
  }
}
    `)

export const useCreateAnnouncementMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    CreateAnnouncementMutation,
    TError,
    CreateAnnouncementMutationVariables,
    TContext
  >
) => {
  return useMutation<
    CreateAnnouncementMutation,
    TError,
    CreateAnnouncementMutationVariables,
    TContext
  >({
    mutationKey: ["CreateAnnouncement"],
    mutationFn: useFetchData<
      CreateAnnouncementMutation,
      CreateAnnouncementMutationVariables
    >(CreateAnnouncementDocument),
    ...options,
  })
}

export const SubmitSupportTicketDocument = new TypedDocumentString(`
    mutation SubmitSupportTicket($type: String!, $title: String!, $description: String!) {
  submitSupportTicket(type: $type, title: $title, description: $description) {
    id
    type
    title
    description
    status
    createdAt
  }
}
    `)

export const useSubmitSupportTicketMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    SubmitSupportTicketMutation,
    TError,
    SubmitSupportTicketMutationVariables,
    TContext
  >
) => {
  return useMutation<
    SubmitSupportTicketMutation,
    TError,
    SubmitSupportTicketMutationVariables,
    TContext
  >({
    mutationKey: ["SubmitSupportTicket"],
    mutationFn: useFetchData<
      SubmitSupportTicketMutation,
      SubmitSupportTicketMutationVariables
    >(SubmitSupportTicketDocument),
    ...options,
  })
}

export const PublishedResultSnapshotDocument = new TypedDocumentString(`
    query PublishedResultSnapshot($orgId: ID!, $challengeId: ID!) {
  publishedResultSnapshot(orgId: $orgId, challengeId: $challengeId) {
    id
    orgId
    challengeId
    versionNumber
    status
    generatedAt
    publishedAt
    publishedByUserId
    reason
    entries {
      id
      submissionId
      rank
      aggregateScore
      judgeCount
      disqualified
    }
  }
}
    `)

export const usePublishedResultSnapshotQuery = <
  TData = PublishedResultSnapshotQuery,
  TError = unknown,
>(
  variables: PublishedResultSnapshotQueryVariables,
  options?: Omit<
    UseQueryOptions<PublishedResultSnapshotQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      PublishedResultSnapshotQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<PublishedResultSnapshotQuery, TError, TData>({
    queryKey: ["PublishedResultSnapshot", variables],
    queryFn: useFetchData<
      PublishedResultSnapshotQuery,
      PublishedResultSnapshotQueryVariables
    >(PublishedResultSnapshotDocument).bind(null, variables),
    ...options,
  })
}

export const useInfinitePublishedResultSnapshotQuery = <
  TData = InfiniteData<PublishedResultSnapshotQuery>,
  TError = unknown,
>(
  variables: PublishedResultSnapshotQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<PublishedResultSnapshotQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      PublishedResultSnapshotQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    PublishedResultSnapshotQuery,
    PublishedResultSnapshotQueryVariables
  >(PublishedResultSnapshotDocument)
  return useInfiniteQuery<PublishedResultSnapshotQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "PublishedResultSnapshot.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ResultSnapshotVersionsDocument = new TypedDocumentString(`
    query ResultSnapshotVersions($orgId: ID!, $challengeId: ID!) {
  resultSnapshotVersions(orgId: $orgId, challengeId: $challengeId) {
    id
    versionNumber
    status
    generatedAt
    publishedAt
    reason
  }
}
    `)

export const useResultSnapshotVersionsQuery = <
  TData = ResultSnapshotVersionsQuery,
  TError = unknown,
>(
  variables: ResultSnapshotVersionsQueryVariables,
  options?: Omit<
    UseQueryOptions<ResultSnapshotVersionsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<
      ResultSnapshotVersionsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  return useQuery<ResultSnapshotVersionsQuery, TError, TData>({
    queryKey: ["ResultSnapshotVersions", variables],
    queryFn: useFetchData<
      ResultSnapshotVersionsQuery,
      ResultSnapshotVersionsQueryVariables
    >(ResultSnapshotVersionsDocument).bind(null, variables),
    ...options,
  })
}

export const useInfiniteResultSnapshotVersionsQuery = <
  TData = InfiniteData<ResultSnapshotVersionsQuery>,
  TError = unknown,
>(
  variables: ResultSnapshotVersionsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ResultSnapshotVersionsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ResultSnapshotVersionsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<
    ResultSnapshotVersionsQuery,
    ResultSnapshotVersionsQueryVariables
  >(ResultSnapshotVersionsDocument)
  return useInfiniteQuery<ResultSnapshotVersionsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? [
          "ResultSnapshotVersions.infinite",
          variables,
        ],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const ResultSnapshotDocument = new TypedDocumentString(`
    query ResultSnapshot($orgId: ID!, $snapshotId: ID!) {
  resultSnapshot(orgId: $orgId, snapshotId: $snapshotId) {
    id
    orgId
    challengeId
    versionNumber
    status
    generatedAt
    publishedAt
    publishedByUserId
    reason
    entries {
      id
      submissionId
      rank
      aggregateScore
      judgeCount
      disqualified
    }
  }
}
    `)

export const useResultSnapshotQuery = <
  TData = ResultSnapshotQuery,
  TError = unknown,
>(
  variables: ResultSnapshotQueryVariables,
  options?: Omit<
    UseQueryOptions<ResultSnapshotQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<ResultSnapshotQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<ResultSnapshotQuery, TError, TData>({
    queryKey: ["ResultSnapshot", variables],
    queryFn: useFetchData<ResultSnapshotQuery, ResultSnapshotQueryVariables>(
      ResultSnapshotDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfiniteResultSnapshotQuery = <
  TData = InfiniteData<ResultSnapshotQuery>,
  TError = unknown,
>(
  variables: ResultSnapshotQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<ResultSnapshotQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      ResultSnapshotQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<ResultSnapshotQuery, ResultSnapshotQueryVariables>(
    ResultSnapshotDocument
  )
  return useInfiniteQuery<ResultSnapshotQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["ResultSnapshot.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const PrepareResultsDocument = new TypedDocumentString(`
    query PrepareResults($orgId: ID!, $challengeId: ID!) {
  prepareResults(orgId: $orgId, challengeId: $challengeId) {
    ready
    issues {
      code
      message
      assignmentId
      submissionId
    }
    policy
    rubricSnapshot
    rubricId
    roundId
    entries {
      submissionId
      rank
      aggregateScore
      judgeCount
      disqualified
      tieBreakData
    }
  }
}
    `)

export const usePrepareResultsQuery = <
  TData = PrepareResultsQuery,
  TError = unknown,
>(
  variables: PrepareResultsQueryVariables,
  options?: Omit<
    UseQueryOptions<PrepareResultsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseQueryOptions<PrepareResultsQuery, TError, TData>["queryKey"]
  }
) => {
  return useQuery<PrepareResultsQuery, TError, TData>({
    queryKey: ["PrepareResults", variables],
    queryFn: useFetchData<PrepareResultsQuery, PrepareResultsQueryVariables>(
      PrepareResultsDocument
    ).bind(null, variables),
    ...options,
  })
}

export const useInfinitePrepareResultsQuery = <
  TData = InfiniteData<PrepareResultsQuery>,
  TError = unknown,
>(
  variables: PrepareResultsQueryVariables,
  options: Omit<
    UseInfiniteQueryOptions<PrepareResultsQuery, TError, TData>,
    "queryKey"
  > & {
    queryKey?: UseInfiniteQueryOptions<
      PrepareResultsQuery,
      TError,
      TData
    >["queryKey"]
  }
) => {
  const query = useFetchData<PrepareResultsQuery, PrepareResultsQueryVariables>(
    PrepareResultsDocument
  )
  return useInfiniteQuery<PrepareResultsQuery, TError, TData>(
    (() => {
      const { queryKey: optionsQueryKey, ...restOptions } = options
      return {
        queryKey: optionsQueryKey ?? ["PrepareResults.infinite", variables],
        queryFn: (metaData) =>
          query({ ...variables, ...(metaData.pageParam ?? {}) }),
        ...restOptions,
      }
    })()
  )
}

export const PublishResultSnapshotDocument = new TypedDocumentString(`
    mutation PublishResultSnapshot($orgId: ID!, $challengeId: ID!, $reason: String) {
  publishResultSnapshot(orgId: $orgId, challengeId: $challengeId, reason: $reason) {
    published
    snapshotId
    versionNumber
  }
}
    `)

export const usePublishResultSnapshotMutation = <
  TError = unknown,
  TContext = unknown,
>(
  options?: UseMutationOptions<
    PublishResultSnapshotMutation,
    TError,
    PublishResultSnapshotMutationVariables,
    TContext
  >
) => {
  return useMutation<
    PublishResultSnapshotMutation,
    TError,
    PublishResultSnapshotMutationVariables,
    TContext
  >({
    mutationKey: ["PublishResultSnapshot"],
    mutationFn: useFetchData<
      PublishResultSnapshotMutation,
      PublishResultSnapshotMutationVariables
    >(PublishResultSnapshotDocument),
    ...options,
  })
}

export const ChallengeRealtimeDocument = new TypedDocumentString(`
    subscription ChallengeRealtime($challengeId: ID!) {
  challengeRealtime(challengeId: $challengeId) {
    type
    sequence
    orgId
    challengeId
    entityType
    entityId
    payload
    occurredAt
  }
}
    `)
