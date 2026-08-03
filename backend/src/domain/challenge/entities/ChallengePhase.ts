/**
 * Operational phase is derived from administrative status + schedule timestamps.
 * Never persist as the sole source of truth (avoids drift from OPEN/CLOSED flags).
 */
export type ChallengeAdminStatus = "DRAFT" | "PUBLISHED" | "CANCELLED" | "ARCHIVED";

export type OperationalPhase =
  | "DRAFT"
  | "UPCOMING"
  | "REGISTRATION_OPEN"
  | "REGISTRATION_CLOSED"
  | "TEAM_FORMATION"
  | "SUBMISSIONS_OPEN"
  | "SUBMISSIONS_CLOSED"
  | "JUDGING"
  | "AWAITING_RESULTS"
  | "RESULTS_PUBLISHED"
  | "CANCELLED"
  | "ARCHIVED";

export interface ChallengeScheduleInput {
  readonly administrativeStatus: ChallengeAdminStatus;
  readonly registrationOpensAt: Date | null;
  readonly registrationClosesAt: Date | null;
  readonly teamFormationOpensAt: Date | null;
  readonly teamFormationClosesAt: Date | null;
  readonly startsAt: Date | null;
  readonly submissionDeadline: Date | null;
  readonly endsAt: Date | null;
  readonly resultsPublic: boolean;
  /** Optional per-round windows (first round used when present) */
  readonly submissionOpensAt?: Date | null;
  readonly submissionClosesAt?: Date | null;
  readonly judgingOpensAt?: Date | null;
  readonly judgingClosesAt?: Date | null;
}

export function deriveOperationalPhase(
  schedule: ChallengeScheduleInput,
  now: Date,
): OperationalPhase {
  if (schedule.administrativeStatus === "DRAFT") return "DRAFT";
  if (schedule.administrativeStatus === "CANCELLED") return "CANCELLED";
  if (schedule.administrativeStatus === "ARCHIVED") return "ARCHIVED";

  // PUBLISHED
  const regOpen = schedule.registrationOpensAt ?? schedule.startsAt;
  // Legacy schedules without an explicit registration close stop accepting
  // registrations when the challenge starts. Falling back to the submission
  // deadline would hide the submission phase for the entire submission window.
  const regClose = schedule.registrationClosesAt ?? schedule.startsAt;
  const subOpen = schedule.submissionOpensAt ?? schedule.startsAt;
  const subClose = schedule.submissionClosesAt ?? schedule.submissionDeadline;
  const judgeOpen = schedule.judgingOpensAt ?? subClose;
  const judgeClose = schedule.judgingClosesAt ?? schedule.endsAt;

  if (regOpen && now < regOpen) return "UPCOMING";

  if (regOpen && regClose && now >= regOpen && now < regClose) {
    // Team formation may overlap registration
    if (
      schedule.teamFormationOpensAt &&
      schedule.teamFormationClosesAt &&
      now >= schedule.teamFormationOpensAt &&
      now < schedule.teamFormationClosesAt
    ) {
      return "TEAM_FORMATION";
    }
    return "REGISTRATION_OPEN";
  }

  if (subOpen && now < subOpen) {
    if (regClose && now >= regClose) return "REGISTRATION_CLOSED";
    return "UPCOMING";
  }

  if (subOpen && subClose && now >= subOpen && now < subClose) {
    return "SUBMISSIONS_OPEN";
  }

  if (subClose && judgeOpen && now >= subClose && now < judgeOpen) {
    return "SUBMISSIONS_CLOSED";
  }

  if (judgeOpen && judgeClose && now >= judgeOpen && now < judgeClose) {
    return "JUDGING";
  }

  if (judgeClose && now >= judgeClose) {
    return schedule.resultsPublic ? "RESULTS_PUBLISHED" : "AWAITING_RESULTS";
  }

  if (regClose && now >= regClose && (!subOpen || now < subOpen)) {
    return "REGISTRATION_CLOSED";
  }

  return "UPCOMING";
}

export function phaseAllowsRegistration(phase: OperationalPhase): boolean {
  return phase === "REGISTRATION_OPEN" || phase === "TEAM_FORMATION";
}

export function phaseAllowsSubmissions(phase: OperationalPhase): boolean {
  return phase === "SUBMISSIONS_OPEN";
}

export function phaseAllowsTeamFormation(phase: OperationalPhase): boolean {
  return (
    phase === "REGISTRATION_OPEN" ||
    phase === "TEAM_FORMATION" ||
    phase === "SUBMISSIONS_OPEN"
  );
}
