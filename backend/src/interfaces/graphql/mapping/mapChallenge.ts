import type { Challenge } from "../../../domain/challenge/entities/Challenge";

/**
 * The single GraphQL projection for a `Challenge`.
 *
 * Previously duplicated in `challenge.resolvers.ts` and `admin.resolvers.ts`, and the two
 * copies had diverged: the admin copy omitted `timezone`, `registrationMode`,
 * `registrationApprovalRequired`, both registration window bounds, both team-formation window
 * bounds, and `scheduleVersion`. Those fields are non-null or exposed in the schema, so
 * `challengeBySlug` and `publicChallengeBySlug` silently returned nulls for the registration
 * windows that the public challenge page needs. One mapper removes the class of bug.
 *
 * `operationalPhase` is the only clock-derived field; see `rephaseChallenge` for why that
 * matters when a payload is served from cache.
 */
export function mapChallenge(c: Challenge, now: Date) {
  return {
    id: c.id,
    orgId: c.orgId,
    title: c.title,
    slug: c.slug,
    description: c.description,
    administrativeStatus: c.administrativeStatus,
    operationalPhase: c.operationalPhase(now),
    visibility: c.visibility,
    timezone: c.timezone,
    registrationMode: c.registrationMode,
    registrationApprovalRequired: c.registrationApprovalRequired,
    registrationOpensAt: c.registrationOpensAt?.toISOString() ?? null,
    registrationClosesAt: c.registrationClosesAt?.toISOString() ?? null,
    teamFormationOpensAt: c.teamFormationOpensAt?.toISOString() ?? null,
    teamFormationClosesAt: c.teamFormationClosesAt?.toISOString() ?? null,
    startsAt: c.startsAt?.toISOString() ?? null,
    endsAt: c.endsAt?.toISOString() ?? null,
    submissionDeadline: c.submissionDeadline?.toISOString() ?? null,
    tags: c.tags,
    allowMultipleTeams: c.allowMultipleTeams,
    resultsPublic: c.resultsPublic,
    submissionsPublic: c.submissionsPublic,
    maxTeamSize: c.maxTeamSize,
    scheduleVersion: c.scheduleVersion,
    version: c.version,
    createdAt: c.createdAt.toISOString(),
  };
}

export type MappedChallenge = ReturnType<typeof mapChallenge>;
