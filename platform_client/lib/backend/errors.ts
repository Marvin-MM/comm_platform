/**
 * Central GraphQL error mapper (§13).
 *
 * The code set here is the one the backend actually puts in `extensions.code`, which is not
 * the same as its internal `DomainError["code"]`. `publicErrorCode()` in
 * `backend/src/interfaces/graphql/errors/mapDomainError.ts` renames several on the way out:
 *
 *   VALIDATION   → VALIDATION_FAILED      RATE_LIMIT → RATE_LIMITED
 *   UNAUTHORIZED → UNAUTHENTICATED        PRECONDITION and INVARIANT → CONFLICT
 *
 * and `mapUnknownError()` emits `INTERNAL_ERROR`, not `INTERNAL_SERVER_ERROR`.
 *
 * A previous revision of this file keyed on the internal names. The result was that
 * `VALIDATION_FAILED` and `RATE_LIMITED` matched nothing and fell through to the generic
 * handler, so **every form validation failure and every rate limit rendered as "Something went
 * wrong… try again" with `retryable: true`** — telling users to retry precisely when retrying
 * is what the limiter is defending against. `backend-error-codes.contract.test.ts` now reads
 * the backend's own source and fails when a code it can emit is missing here.
 *
 * Never surface stack traces, SQL, Redis or queue internals.
 */

export type GraphqlErrorLike = {
  message?: string;
  extensions?: {
    code?: string;
    reason?: string;
    retryAfterSeconds?: number;
    details?:
      | Array<{ path?: string; message: string; code?: string }>
      | Record<string, unknown>
      | null;
  };
};

export type MappedError = {
  code: string;
  title: string;
  message: string;
  /** Whether offering a retry control is honest. False for anything the user must change. */
  retryable: boolean;
  /** Whether the user must sign in, or re-prove who they are, before this can succeed. */
  reauth: boolean;
  /** Server-side field errors, keyed by form field path. */
  fieldErrors: Record<string, string>;
  /** Present on RATE_LIMITED so the UI can count down instead of guessing. */
  retryAfterSeconds?: number;
};

type CodeMeta = {
  title: string;
  message: string;
  retryable: boolean;
  reauth: boolean;
  /**
   * When set, the backend's own message is suppressed in favour of the one here.
   *
   * Used only where the server text is an internal phrase ("Unexpected error") or where a
   * precise product explanation beats a terse domain sentence. Everywhere else the backend
   * message wins, because it knows which of several conditions actually failed.
   */
  preferLocalMessage?: boolean;
};

// ─── Envelope codes ──────────────────────────────────────────────────────────

const ENVELOPE: Record<string, CodeMeta> = {
  UNAUTHENTICATED: {
    title: "Sign in required",
    message: "Your session is missing or has expired. Sign in to continue.",
    retryable: false,
    reauth: true,
    preferLocalMessage: true,
  },
  // Emitted directly in one place rather than through publicErrorCode. Kept so that path is
  // not left to the fallback.
  UNAUTHORIZED: {
    title: "Sign in required",
    message: "Your session is missing or has expired. Sign in to continue.",
    retryable: false,
    reauth: true,
    preferLocalMessage: true,
  },
  FORBIDDEN: {
    title: "Not allowed",
    message: "You do not have permission to do this.",
    retryable: false,
    reauth: false,
  },
  NOT_FOUND: {
    title: "Not found",
    message: "We could not find what you were looking for.",
    retryable: false,
    reauth: false,
  },
  CONFLICT: {
    // Also where PRECONDITION and INVARIANT land, so the wording has to fit "not allowed in
    // the current state" as well as "someone else changed this".
    title: "Not possible right now",
    message: "The current state does not allow this. Refresh and try again.",
    retryable: true,
    reauth: false,
  },
  VALIDATION_FAILED: {
    title: "Check your input",
    message: "Please correct the highlighted fields.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  RATE_LIMITED: {
    title: "Too many attempts",
    message: "Please wait a moment before trying again.",
    retryable: true,
    reauth: false,
    preferLocalMessage: true,
  },
  INTERNAL_ERROR: {
    title: "Something went wrong",
    message: "Please try again. If it keeps happening, contact support.",
    retryable: true,
    reauth: false,
    preferLocalMessage: true,
  },
  VERSION_CONFLICT: {
    title: "Someone else changed this",
    message:
      "This was updated while you were working. Review the latest values before retrying.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  IDEMPOTENCY_CONFLICT: {
    title: "Conflicting retry",
    message:
      "This request was already submitted with different values. Reload and start again.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
};

// ─── Transport and query-protection codes ────────────────────────────────────

const TRANSPORT: Record<string, CodeMeta> = {
  PERSISTED_QUERY_NOT_FOUND: {
    title: "Please reload",
    message: "The app is out of date with the server. Reload to continue.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  PERSISTED_QUERY_REQUIRED: {
    title: "Please reload",
    message: "The app is out of date with the server. Reload to continue.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  QUERY_COST_EXCEEDED: {
    title: "Request too large",
    message: "Narrow the filters or ask for fewer items at a time.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  INTROSPECTION_DISABLED: {
    title: "Not available",
    message: "Schema introspection is disabled on this environment.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  QUOTA_EXCEEDED: {
    title: "Limit reached",
    message: "This organization has reached its plan limit for this action.",
    retryable: false,
    reauth: false,
  },
  SUBSCRIPTIONS_UNAVAILABLE: {
    title: "Live updates unavailable",
    message: "Real-time updates are not available here. Data will refresh periodically.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  BAD_GATEWAY: {
    title: "Service unavailable",
    message: "We could not reach the server. Try again in a moment.",
    retryable: true,
    reauth: false,
    preferLocalMessage: true,
  },
};

// ─── Identity and account security (§9, §10.8, §20.3) ────────────────────────

const IDENTITY: Record<string, CodeMeta> = {
  CAPTCHA_FAILED: {
    title: "Verification failed",
    message: "Complete the verification challenge and try again.",
    retryable: true,
    reauth: false,
    preferLocalMessage: true,
  },
  EMAIL_ALREADY_REGISTERED: {
    title: "Email unavailable",
    message: "That address cannot be used. Try signing in or resetting your password.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  EMAIL_UNCHANGED: {
    title: "No change",
    message: "That is already your email address.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  EMAIL_CHANGE_SUPERSEDED: {
    title: "Request superseded",
    message: "A newer email change request replaced this one. Start again.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  VERIFICATION_CODE_INVALID: {
    title: "Incorrect code",
    message: "That code is not correct. Check the six digits and try again.",
    retryable: true,
    reauth: false,
    preferLocalMessage: true,
  },
  VERIFICATION_CODE_EXPIRED: {
    title: "Code expired",
    message: "That code has expired. Request a new one.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  VERIFICATION_ATTEMPTS_EXHAUSTED: {
    title: "Too many attempts",
    message: "This code is no longer usable. Request a new one to continue.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  RESET_GRANT_INVALID: {
    title: "Link no longer valid",
    message: "This password reset has expired or was already used. Start again.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  PASSWORD_UNCHANGED: {
    title: "Choose a different password",
    message: "Your new password must be different from the current one.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  PASSWORD_NOT_SET: {
    title: "No password on this account",
    message: "This account signs in with a provider. Set a password first.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  PASSWORD_COMPROMISED: {
    title: "Choose a stronger password",
    message:
      "This password appears in known breach data. Choose one you have not used elsewhere.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  RECENT_AUTH_REQUIRED: {
    title: "Confirm it is you",
    message: "Re-enter your password to continue with this change.",
    retryable: false,
    // Not a signed-out state: the session is valid, it is simply not fresh enough for a
    // sensitive change. The UI must prompt in place rather than bounce to the login page.
    reauth: true,
    preferLocalMessage: true,
  },
  OAUTH_LINK_REQUIRED: {
    title: "Link this provider first",
    message:
      "An account already uses this email. Sign in, then link this provider from settings.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  OAUTH_IDENTITY_TAKEN: {
    title: "Already linked elsewhere",
    message: "That provider account is linked to a different user.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  OAUTH_PROVIDER_ALREADY_LINKED: {
    title: "Already linked",
    message: "This provider is already connected to your account.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  OAUTH_PROVIDER_NOT_LINKED: {
    title: "Not linked",
    message: "This provider is not connected to your account.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  LAST_LOGIN_METHOD: {
    title: "Keep at least one way in",
    message:
      "This is your only sign-in method. Add a password or another provider before removing it.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  ACCOUNT_ALREADY_DELETED: {
    title: "Already scheduled",
    message: "This account is already scheduled for deletion.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  NO_DELETION_PENDING: {
    title: "Nothing to cancel",
    message: "There is no pending deletion on this account.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  LAST_ORGANIZATION_OWNER: {
    title: "Transfer ownership first",
    message:
      "You are the only owner of an active organization. Transfer ownership or close it first.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
};

// ─── Slugs (§21) ─────────────────────────────────────────────────────────────

const SLUG: Record<string, CodeMeta> = {
  SLUG_RESERVED: {
    title: "Reserved name",
    message: "That name is reserved by the platform. Choose another.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  SLUG_TOO_SHORT: {
    title: "Name too short",
    message: "Use at least three characters.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  SLUG_REQUIRED: {
    title: "Name required",
    message: "Enter a name using letters and numbers.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  SLUG_NUMERIC: {
    title: "Add some letters",
    message: "A name cannot be only numbers.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
};

// ─── Challenge, participation, teams (§20, §22) ──────────────────────────────

const PARTICIPATION: Record<string, CodeMeta> = {
  PUBLISH_READINESS: {
    title: "Not ready to publish",
    message: "Some required details are missing. Review the highlighted steps.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  REGISTRATION_CLOSED: {
    title: "Registration closed",
    message: "Registration for this challenge is no longer open.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  CHALLENGE_NOT_OPEN: {
    title: "Not open",
    message: "This challenge is not accepting this action right now.",
    retryable: false,
    reauth: false,
  },
  PARTICIPANT_NOT_APPROVED: {
    title: "Approval needed",
    message: "Your registration has to be approved before you can do this.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  TEAM_ROSTER_LOCKED: {
    title: "Roster locked",
    message:
      "The organizer has locked this team's roster. Members cannot be added or removed.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  TEAM_CAPACITY_REACHED: {
    title: "Team is full",
    message: "This team filled up. Refresh to see the current roster.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
};

// ─── Submissions and media (§23, §24) ────────────────────────────────────────

const SUBMISSION: Record<string, CodeMeta> = {
  SUBMISSION_WINDOW_CLOSED: {
    title: "Deadline passed",
    message: "The submission window has closed for this challenge.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  SUBMISSION_ALREADY_FINALIZED: {
    title: "Already submitted",
    message: "This submission is final. Ask an organizer to reopen it if you need changes.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  SUBMISSION_ALREADY_EDITABLE: {
    title: "Already open",
    message: "This submission is already editable.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  REASON_REQUIRED: {
    title: "Reason required",
    message: "Enter a reason. It is recorded in the audit log.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  MEDIA_NOT_READY: {
    title: "Media still processing",
    message: "Wait for every image to finish verifying before continuing.",
    retryable: true,
    reauth: false,
    preferLocalMessage: true,
  },
  MEDIA_TOO_LARGE: {
    title: "File too large",
    message: "This image exceeds the size limit. Choose a smaller one.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  MEDIA_SIGNATURE_INVALID: {
    title: "Upload could not be verified",
    message: "We could not verify this upload. Try uploading it again.",
    retryable: true,
    reauth: false,
    preferLocalMessage: true,
  },
  MEDIA_PUBLIC_ID_MISMATCH: {
    title: "Upload could not be verified",
    message: "We could not verify this upload. Try uploading it again.",
    retryable: true,
    reauth: false,
    preferLocalMessage: true,
  },
  MEDIA_RESOURCE_INVALID: {
    title: "Unsupported file",
    message: "That file is not a supported image.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  MEDIA_INTENT_EXPIRED: {
    title: "Upload expired",
    message: "This upload took too long to start. Try again.",
    retryable: true,
    reauth: false,
    preferLocalMessage: true,
  },
  MEDIA_FORMAT_NOT_ALLOWED: {
    title: "Unsupported format",
    message: "Use a JPEG, PNG, WebP or GIF image.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  MEDIA_DIMENSIONS_INVALID: {
    title: "Image dimensions not allowed",
    message: "This image is outside the allowed dimensions.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
};

// ─── Judging and results (§25, §26) ──────────────────────────────────────────

const JUDGING: Record<string, CodeMeta> = {
  JUDGE_NOT_ASSIGNED: {
    title: "Not assigned",
    message: "You are not assigned to judge this submission.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  SCORECARD_ALREADY_FINALIZED: {
    title: "Scorecard is final",
    message: "This scorecard was submitted and is locked. Ask an organizer to reopen it.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  JUDGING_ALREADY_STARTED: {
    title: "Judging has begun",
    message: "Scoring rules cannot change once scorecards have been finalized.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  JUDGING_POLICY_NOT_DRAFT: {
    title: "Policy already active",
    message: "An active policy is immutable. Define a new version instead.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  RESULTS_NOT_READY: {
    title: "Results not ready",
    message: "Judging is not complete enough to publish. Review the outstanding items.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  TRIM_FRACTION_OUT_OF_RANGE: {
    title: "Check the trim fraction",
    message: "The trim fraction must be at least 0 and less than 0.5.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  TRIM_FRACTION_REQUIRES_TRIMMED_MEAN: {
    title: "Trim needs a trimmed mean",
    message: "A trim fraction only applies when the method is a trimmed mean.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  MINIMUM_JUDGES_OUT_OF_RANGE: {
    title: "Check the minimum judges",
    message: "The minimum number of judges must be between 1 and 100.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  DECIMAL_PLACES_OUT_OF_RANGE: {
    title: "Check the rounding",
    message: "Decimal places must be between 0 and 10.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  FINALIST_COUNT_OUT_OF_RANGE: {
    title: "Check the finalist count",
    message: "The finalist count must be empty or at least 1.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  TIE_BREAK_SEQUENCE_EMPTY: {
    title: "Tie-break rules required",
    message: "Choose at least one tie-break rule.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  TIE_BREAK_SEQUENCE_DUPLICATED: {
    title: "Duplicate tie-break rule",
    message: "Each tie-break rule can appear only once.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  TIE_BREAK_SEQUENCE_NOT_TOTAL: {
    title: "Tie-break must be decisive",
    message:
      "End the sequence with a rule that always decides, so ranking is never ambiguous.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
  TIE_BREAK_RULE_UNKNOWN: {
    title: "Unknown tie-break rule",
    message: "One of the selected tie-break rules is not recognised.",
    retryable: false,
    reauth: false,
    preferLocalMessage: true,
  },
};

const CODE_META: Record<string, CodeMeta> = {
  ...ENVELOPE,
  ...TRANSPORT,
  ...IDENTITY,
  ...SLUG,
  ...PARTICIPATION,
  ...SUBMISSION,
  ...JUDGING,
};

/** Exported so the contract test can compare it against the backend's emitted codes. */
export const MAPPED_ERROR_CODES: ReadonlySet<string> = new Set(Object.keys(CODE_META));

const FALLBACK = CODE_META.INTERNAL_ERROR!;

/**
 * Messages the backend produces for internal faults. Never shown: they describe the server's
 * state, not anything the user can act on.
 */
const OPAQUE_SERVER_MESSAGES = new Set(["Unexpected error", "Validation failed"]);

export function extractGraphqlErrors(error: unknown): GraphqlErrorLike[] {
  if (!error || typeof error !== "object") return [];
  const e = error as {
    response?: { errors?: GraphqlErrorLike[] };
    errors?: GraphqlErrorLike[];
  };
  if (Array.isArray(e.response?.errors)) return e.response.errors;
  if (Array.isArray(e.errors)) return e.errors;
  return [];
}

/**
 * Pulls server-side field errors out of `extensions.details`.
 *
 * The backend emits `[{ path, message }]` for Zod failures and for domain validation that
 * knows which field is at fault. Attaching these to the offending inputs is the difference
 * between "check your input" and a form that points at the problem.
 */
export function fieldErrorsFromGraphql(error: unknown): Record<string, string> {
  const details = extractGraphqlErrors(error)[0]?.extensions?.details;
  if (!Array.isArray(details)) return {};
  const fieldErrors: Record<string, string> = {};
  for (const detail of details) {
    if (detail.path && detail.message) fieldErrors[detail.path] = detail.message;
  }
  return fieldErrors;
}

export function mapGraphqlErrorDetailed(error: unknown): MappedError {
  const errors = extractGraphqlErrors(error);
  const first = errors[0];
  const code = first?.extensions?.code ?? "INTERNAL_ERROR";
  const meta = CODE_META[code] ?? FALLBACK;
  const fieldErrors = fieldErrorsFromGraphql(error);

  // The backend's own message is preferred wherever it is safe and specific, because it knows
  // which of several conditions actually failed. It is suppressed only for internal phrases
  // and for codes whose product explanation beats the domain sentence.
  const serverMessage = first?.message;
  const useServerMessage =
    Boolean(serverMessage) &&
    !OPAQUE_SERVER_MESSAGES.has(serverMessage!) &&
    !meta.preferLocalMessage &&
    code !== "INTERNAL_ERROR";

  let message = useServerMessage ? serverMessage! : meta.message;

  // Field errors are more useful than any summary, so they replace it when present. Gated on
  // the code that is actually emitted — the previous revision checked for "VALIDATION", which
  // the backend never sends, so this branch could never run.
  if (Object.keys(fieldErrors).length > 0 && code === "VALIDATION_FAILED") {
    message = Object.values(fieldErrors).join(" ");
  }

  const retryAfterSeconds = first?.extensions?.retryAfterSeconds;

  return {
    code,
    title: meta.title,
    message,
    retryable: meta.retryable,
    reauth: meta.reauth,
    fieldErrors,
    ...(typeof retryAfterSeconds === "number" ? { retryAfterSeconds } : {}),
  };
}

export function mapGraphqlError(error: unknown): string {
  return mapGraphqlErrorDetailed(error).message;
}

export function mapGraphqlErrorCode(error: unknown): string | undefined {
  return extractGraphqlErrors(error)[0]?.extensions?.code;
}
