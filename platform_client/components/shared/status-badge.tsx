import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type {
  ChallengeAdministrativeStatus,
  ChallengeOperationalPhase,
  OrgStatus,
  RegistrationStatus,
  TeamStatus,
} from "@/lib/graphql/generated/client/graphql";

/**
 * Status labels and tones.
 *
 * Every map is typed `Record<Enum, …>` rather than `Record<string, …>`. That is the whole
 * point: with `enumsAsTypes` the generated types are string unions, so adding a value to the
 * backend enum turns into a compile error here instead of a grey fallback badge that nobody
 * notices. The previous `Record<string, …>` maps covered five values — two of which
 * (`OPEN`, `CLOSED`) were not members of *either* challenge enum, so they could never match —
 * and silently fell back for ten operational phases, `CANCELLED`, and `CLOSED`.
 *
 * Tone is carried by a semantic design token, never by a raw palette colour, and the label is
 * always rendered: colour is never the sole indicator (§14.1, §31).
 */

type Entry = { label: string; tone: Tone };

/**
 * Semantic tones rather than colours. `warning` means "needs attention", not "amber" — so a
 * theme change or a contrast fix happens in one place instead of across every status map.
 */
type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "muted";

const TONE_CLASS: Record<Tone, string> = {
  neutral: "border-transparent bg-status-neutral-surface text-status-neutral-foreground",
  info: "border-transparent bg-status-info-surface text-status-info-foreground",
  success: "border-transparent bg-status-success-surface text-status-success-foreground",
  warning: "border-transparent bg-status-warning-surface text-status-warning-foreground",
  danger: "border-transparent bg-status-danger-surface text-status-danger-foreground",
  muted: "border-transparent bg-muted text-muted-foreground",
};

const CHALLENGE_ADMIN_STATUS: Record<ChallengeAdministrativeStatus, Entry> = {
  DRAFT: { label: "Draft", tone: "muted" },
  PUBLISHED: { label: "Published", tone: "info" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
  ARCHIVED: { label: "Archived", tone: "neutral" },
};

/**
 * The derived phase a participant actually reads. Tones follow "can I act on this now":
 * success where something is open to the user, warning where a window is closing or work is
 * pending, neutral where the challenge is simply elsewhere in its life.
 */
const CHALLENGE_PHASE: Record<ChallengeOperationalPhase, Entry> = {
  DRAFT: { label: "Draft", tone: "muted" },
  UPCOMING: { label: "Upcoming", tone: "info" },
  REGISTRATION_OPEN: { label: "Registration open", tone: "success" },
  REGISTRATION_CLOSED: { label: "Registration closed", tone: "neutral" },
  TEAM_FORMATION: { label: "Team formation", tone: "success" },
  SUBMISSIONS_OPEN: { label: "Submissions open", tone: "success" },
  SUBMISSIONS_CLOSED: { label: "Submissions closed", tone: "neutral" },
  JUDGING: { label: "Judging", tone: "warning" },
  AWAITING_RESULTS: { label: "Awaiting results", tone: "warning" },
  RESULTS_PUBLISHED: { label: "Results published", tone: "info" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
  ARCHIVED: { label: "Archived", tone: "neutral" },
};

const ORG_STATUS: Record<OrgStatus, Entry> = {
  PENDING_ACTIVATION: { label: "Pending", tone: "warning" },
  ACTIVE: { label: "Active", tone: "success" },
  SUSPENDED: { label: "Suspended", tone: "danger" },
  REJECTED: { label: "Rejected", tone: "neutral" },
  // Terminal (§20.3). Distinct from suspended, which is reversible — so it reads as neutral
  // history rather than as an active problem someone should try to fix.
  CLOSED: { label: "Closed", tone: "neutral" },
};

const REGISTRATION_STATUS: Record<RegistrationStatus, Entry> = {
  DRAFT: { label: "Draft", tone: "muted" },
  SUBMITTED: { label: "Submitted", tone: "info" },
  UNDER_REVIEW: { label: "Under review", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
  WAITLISTED: { label: "Waitlisted", tone: "warning" },
  REJECTED: { label: "Not accepted", tone: "danger" },
  WITHDRAWN: { label: "Withdrawn", tone: "neutral" },
};

const TEAM_STATUS: Record<TeamStatus, Entry> = {
  FORMING: { label: "Forming", tone: "info" },
  ACTIVE: { label: "Active", tone: "success" },
  LOCKED: { label: "Roster locked", tone: "warning" },
  WITHDRAWN: { label: "Withdrawn", tone: "neutral" },
  DISQUALIFIED: { label: "Disqualified", tone: "danger" },
};

/**
 * Submission and scorecard statuses are `String!` in the schema rather than enums, so these
 * cannot be exhaustively typed. They are still enumerated here so the common path gets a real
 * label and tone instead of the fallback.
 */
const SUBMISSION_STATUS: Record<string, Entry> = {
  DRAFT: { label: "Draft", tone: "muted" },
  SUBMITTED: { label: "Submitted", tone: "success" },
  WITHDRAWN: { label: "Withdrawn", tone: "neutral" },
  LOCKED: { label: "Locked", tone: "warning" },
  REOPENED: { label: "Reopened", tone: "warning" },
  DISQUALIFIED: { label: "Disqualified", tone: "danger" },
};

const SCORECARD_STATUS: Record<string, Entry> = {
  DRAFT: { label: "In progress", tone: "warning" },
  SUBMITTED: { label: "Submitted", tone: "success" },
  REOPENED: { label: "Reopened", tone: "warning" },
  RECUSED: { label: "Recused", tone: "neutral" },
};

const TICKET_PRIORITY: Record<string, Entry> = {
  LOW: { label: "Low", tone: "muted" },
  NORMAL: { label: "Normal", tone: "neutral" },
  HIGH: { label: "High", tone: "warning" },
  URGENT: { label: "Urgent", tone: "danger" },
};

export type StatusKind =
  | "challenge"
  | "challengePhase"
  | "org"
  | "registration"
  | "team"
  | "submission"
  | "scorecard"
  | "ticketPriority"
  | "generic";

const MAPS: Record<StatusKind, Record<string, Entry> | null> = {
  challenge: CHALLENGE_ADMIN_STATUS,
  challengePhase: CHALLENGE_PHASE,
  org: ORG_STATUS,
  registration: REGISTRATION_STATUS,
  team: TEAM_STATUS,
  submission: SUBMISSION_STATUS,
  scorecard: SCORECARD_STATUS,
  ticketPriority: TICKET_PRIORITY,
  generic: null,
};

type StatusBadgeProps = {
  status: string;
  kind?: StatusKind;
  className?: string;
};

/** Colour is never the sole indicator — the label is always rendered (§31). */
export function StatusBadge({
  status,
  kind = "generic",
  className,
}: StatusBadgeProps) {
  const entry = MAPS[kind]?.[status] ?? {
    // Reached only for a genuinely unknown value. Title-cased so it still reads as a label
    // rather than as a leaked constant.
    label: status.replaceAll("_", " ").toLowerCase(),
    tone: "muted" as const,
  };

  return (
    <Badge
      variant="outline"
      className={cn("capitalize", TONE_CLASS[entry.tone], className)}
    >
      {entry.label}
    </Badge>
  );
}
