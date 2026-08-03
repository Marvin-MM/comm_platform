import type { Challenge } from "../entities/Challenge";
import type { ChallengeRound } from "../entities/ChallengeRound";

export interface PublishReadinessIssue {
  readonly code: string;
  readonly message: string;
  readonly field?: string;
}

export interface PublishReadinessResult {
  readonly ready: boolean;
  readonly issues: ReadonlyArray<PublishReadinessIssue>;
}

/**
 * Structured publish-readiness validation (not a single generic error).
 */
export function evaluatePublishReadiness(
  challenge: Challenge,
  rounds: ReadonlyArray<ChallengeRound>,
  registration?: {
    readonly hasActiveForm: boolean;
    readonly hasActiveTerms: boolean;
  },
): PublishReadinessResult {
  const issues: PublishReadinessIssue[] = [];
  const p = challenge.toProps();

  if (registration && !registration.hasActiveForm) {
    issues.push({
      code: "REGISTRATION_FORM_REQUIRED",
      message: "An active registration form is required",
      field: "registrationForm",
    });
  }
  if (registration && !registration.hasActiveTerms) {
    issues.push({
      code: "REGISTRATION_TERMS_REQUIRED",
      message: "Active challenge terms are required",
      field: "registrationTerms",
    });
  }

  if (!p.title || p.title.trim().length < 2) {
    issues.push({ code: "TITLE_REQUIRED", message: "Title is required", field: "title" });
  }
  if (!p.description || p.description.trim().length < 2) {
    issues.push({
      code: "DESCRIPTION_REQUIRED",
      message: "Description is required",
      field: "description",
    });
  }
  if (!p.slug || p.slug.trim().length < 2) {
    issues.push({ code: "SLUG_REQUIRED", message: "Slug is required", field: "slug" });
  }
  if (!p.timezone) {
    issues.push({
      code: "TIMEZONE_REQUIRED",
      message: "IANA timezone is required",
      field: "timezone",
    });
  }

  const regOpen = p.registrationOpensAt;
  const regClose = p.registrationClosesAt;
  const starts = p.startsAt;
  const deadline = p.submissionDeadline;
  const ends = p.endsAt;

  if (!starts || !deadline || !ends) {
    issues.push({
      code: "SCHEDULE_INCOMPLETE",
      message: "startsAt, submissionDeadline, and endsAt are required",
      field: "schedule",
    });
  } else {
    if (!(starts < deadline)) {
      issues.push({
        code: "INVALID_START_DEADLINE",
        message: "startsAt must be before submissionDeadline",
        field: "startsAt",
      });
    }
    if (!(deadline <= ends)) {
      issues.push({
        code: "INVALID_DEADLINE_ENDS",
        message: "submissionDeadline must be on or before endsAt",
        field: "submissionDeadline",
      });
    }
  }

  if (!regOpen || !regClose) {
    issues.push({
      code: "REGISTRATION_WINDOW_REQUIRED",
      message: "registrationOpensAt and registrationClosesAt are required",
      field: "registrationOpensAt",
    });
  } else if (!(regOpen < regClose)) {
    issues.push({
      code: "INVALID_REGISTRATION_WINDOW",
      message: "registrationOpensAt must be before registrationClosesAt",
      field: "registrationOpensAt",
    });
  } else if (starts && regClose > starts) {
    issues.push({
      code: "REGISTRATION_SUBMISSION_OVERLAP",
      message: "registrationClosesAt must be on or before startsAt",
      field: "registrationClosesAt",
    });
  }

  if (
    (p.teamFormationOpensAt && !p.teamFormationClosesAt) ||
    (!p.teamFormationOpensAt && p.teamFormationClosesAt)
  ) {
    issues.push({
      code: "TEAM_FORMATION_WINDOW_INCOMPLETE",
      message: "Both team formation timestamps are required when either is set",
      field: "teamFormationOpensAt",
    });
  } else if (
    p.teamFormationOpensAt &&
    p.teamFormationClosesAt &&
    !(p.teamFormationOpensAt < p.teamFormationClosesAt)
  ) {
    issues.push({
      code: "INVALID_TEAM_FORMATION_WINDOW",
      message: "teamFormationOpensAt must be before teamFormationClosesAt",
      field: "teamFormationOpensAt",
    });
  }

  if (rounds.length < 1) {
    issues.push({
      code: "ROUND_REQUIRED",
      message: "At least one challenge round is required",
      field: "rounds",
    });
  } else {
    const sorted = [...rounds].sort((a, b) => a.sequence - b.sequence);
    for (let i = 0; i < sorted.length; i++) {
      const r = sorted[i]!;
      if (r.submissionOpensAt && r.submissionClosesAt) {
        if (!(r.submissionOpensAt < r.submissionClosesAt)) {
          issues.push({
            code: "ROUND_SUBMISSION_WINDOW",
            message: `Round ${r.sequence}: submission opens must be before closes`,
            field: `rounds[${i}].submissionOpensAt`,
          });
        }
      }
      if (i > 0) {
        const prev = sorted[i - 1]!;
        if (
          prev.submissionClosesAt &&
          r.submissionOpensAt &&
          prev.submissionClosesAt > r.submissionOpensAt
        ) {
          issues.push({
            code: "ROUND_OVERLAP",
            message: `Round ${r.sequence} overlaps previous round submission window`,
            field: `rounds[${i}]`,
          });
        }
      }
    }
  }

  if (p.maxTeamSize < 1) {
    issues.push({
      code: "MAX_TEAM_SIZE",
      message: "maxTeamSize must be at least 1",
      field: "maxTeamSize",
    });
  }

  return { ready: issues.length === 0, issues };
}
