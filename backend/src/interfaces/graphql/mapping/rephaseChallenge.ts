import {
  deriveOperationalPhase,
  type OperationalPhase,
} from "../../../domain/challenge/entities/ChallengePhase";

/**
 * The subset of a mapped challenge payload that `operationalPhase` is derived from. All of
 * these are durable state; only the phase itself is clock-dependent.
 */
export interface RephasableChallenge {
  readonly administrativeStatus: string;
  readonly operationalPhase: OperationalPhase;
  readonly registrationOpensAt: string | null;
  readonly registrationClosesAt: string | null;
  readonly teamFormationOpensAt: string | null;
  readonly teamFormationClosesAt: string | null;
  readonly startsAt: string | null;
  readonly submissionDeadline: string | null;
  readonly endsAt: string | null;
  readonly resultsPublic: boolean;
}

/**
 * Recomputes `operationalPhase` against the live clock (§13.3, §19).
 *
 * A challenge payload may be served from a cache entry, but its phase must not be: with a
 * 60-second TTL a challenge could report `REGISTRATION_OPEN` a minute after its window
 * closed, or `SUBMISSIONS_OPEN` past the deadline. Everything else in the payload is durable
 * state that only changes through an audited write, and those writes invalidate the entry.
 *
 * Round-specific windows are intentionally not applied here: the cached public payload is the
 * challenge-level projection, which is what `mapChallenge` produces.
 */
export function rephaseChallenge<T extends RephasableChallenge>(
  payload: T,
  now: Date,
): T {
  return {
    ...payload,
    operationalPhase: deriveOperationalPhase(
      {
        administrativeStatus:
          payload.administrativeStatus as Parameters<
            typeof deriveOperationalPhase
          >[0]["administrativeStatus"],
        registrationOpensAt: toDate(payload.registrationOpensAt),
        registrationClosesAt: toDate(payload.registrationClosesAt),
        teamFormationOpensAt: toDate(payload.teamFormationOpensAt),
        teamFormationClosesAt: toDate(payload.teamFormationClosesAt),
        startsAt: toDate(payload.startsAt),
        submissionDeadline: toDate(payload.submissionDeadline),
        endsAt: toDate(payload.endsAt),
        resultsPublic: payload.resultsPublic,
      },
      now,
    ),
  };
}

function toDate(value: string | null): Date | null {
  return value === null ? null : new Date(value);
}
