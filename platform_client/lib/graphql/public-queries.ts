import type { GraphqlResponse } from "@/lib/backend/server-response"

/** Cache-safe GraphQL documents for public Server Components. */

const CHALLENGE_FIELDS = /* GraphQL */ `
  fragment PublicChallengeFields on Challenge {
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
`

export const PUBLIC_CHALLENGES_QUERY = /* GraphQL */ `
  ${CHALLENGE_FIELDS}
  query PublicChallenges(
    $orgId: ID
    $search: String
    $tag: String
    $tagsAny: [String!]
    $administrativeStatus: ChallengeAdministrativeStatus
    $startsAfter: DateTime
    $startsBefore: DateTime
    $endsAfter: DateTime
    $endsBefore: DateTime
    $registrationOpenOnly: Boolean
    $submissionsOpenOnly: Boolean
    $after: String
    $first: Int
  ) {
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
          ...PublicChallengeFields
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`

export const PUBLIC_ORGS_QUERY = /* GraphQL */ `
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
`

export const PUBLIC_ORG_QUERY = /* GraphQL */ `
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
`

export const PUBLIC_CHALLENGE_BY_SLUG_QUERY = /* GraphQL */ `
  ${CHALLENGE_FIELDS}
  query PublicChallengeBySlug($orgSlug: String!, $challengeSlug: String!) {
    publicChallengeBySlug(orgSlug: $orgSlug, challengeSlug: $challengeSlug) {
      ...PublicChallengeFields
    }
  }
`

export const CHALLENGE_BY_ID_QUERY = /* GraphQL */ `
  ${CHALLENGE_FIELDS}
  query Challenge($id: ID!) {
    challenge(id: $id) {
      ...PublicChallengeFields
    }
  }
`

export const PUBLISHED_RESULTS_QUERY = /* GraphQL */ `
  query PublishedResultSnapshot($orgId: ID!, $challengeId: ID!) {
    publishedResultSnapshot(orgId: $orgId, challengeId: $challengeId) {
      id
      versionNumber
      publishedAt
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
`

export type ChallengeNode = {
  id: string
  orgId: string
  title: string
  slug: string
  description: string | null
  administrativeStatus: string
  operationalPhase: string
  visibility: string
  timezone: string
  registrationMode: string
  registrationApprovalRequired: boolean
  registrationOpensAt: string | null
  registrationClosesAt: string | null
  teamFormationOpensAt: string | null
  teamFormationClosesAt: string | null
  startsAt: string | null
  endsAt: string | null
  submissionDeadline: string | null
  tags: string[]
  allowMultipleTeams: boolean
  resultsPublic: boolean
  submissionsPublic: boolean
  maxTeamSize: number
  scheduleVersion: number
  version: number
  createdAt: string
}

export type OrgNode = {
  id: string
  name: string
  slug: string
  description: string | null
  logoUrl: string | null
  status: string
  visibility: string
  createdAt: string
}

/** Resolve a public challenge via slug, with a bounded global fallback. */
export async function findPublicChallengeBySlug(
  challengeSlug: string,
  options?: { orgSlug?: string; orgId?: string; maxPages?: number }
): Promise<ChallengeNode | null> {
  const { publicServerGraphql } =
    await import("@/lib/backend/public-server-executor")

  if (options?.orgSlug) {
    const res = await publicServerGraphql<{
      publicChallengeBySlug: ChallengeNode | null
    }>(PUBLIC_CHALLENGE_BY_SLUG_QUERY, {
      variables: {
        orgSlug: options.orgSlug,
        challengeSlug,
      },
      tags: [
        `public:challenge:${options.orgSlug}:${challengeSlug}`,
        "public:challenges",
      ],
      revalidate: 300,
    })
    if (res.data?.publicChallengeBySlug) {
      return res.data.publicChallengeBySlug
    }
  }

  type ListResult = {
    publicChallenges: {
      edges: Array<{ cursor: string; node: ChallengeNode }>
      pageInfo: { hasNextPage: boolean; endCursor: string | null }
    }
  }
  let after: string | null = null
  const maxPages = options?.maxPages ?? 5

  for (let page = 0; page < maxPages; page += 1) {
    const res: GraphqlResponse<ListResult> =
      await publicServerGraphql<ListResult>(PUBLIC_CHALLENGES_QUERY, {
        variables: {
          search: challengeSlug,
          orgId: options?.orgId,
          administrativeStatus: "PUBLISHED",
          after,
          first: 50,
        },
        tags: ["public:challenges"],
        revalidate: 300,
      })

    const edges = res.data?.publicChallenges.edges ?? []
    const exact = edges.find(
      (edge: { cursor: string; node: ChallengeNode }) =>
        edge.node.slug === challengeSlug
    )
    if (exact) return exact.node

    if (!res.data?.publicChallenges.pageInfo.hasNextPage) break
    after = res.data.publicChallenges.pageInfo.endCursor
    if (!after) break
  }
  return null
}
