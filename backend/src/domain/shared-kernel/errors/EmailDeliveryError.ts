/**
 * Why an email failed, and whether retrying could ever help.
 *
 * Without this distinction every failure looks alike to the queue: an invalid API key burns
 * the full retry budget with exponential backoff before dead-lettering, producing minutes of
 * noise for a condition that no retry can fix, and an operator sees only a generic message.
 */
export type EmailFailureClassification =
  /** The API key is rejected. No retry helps; an operator must replace the credential. */
  | "invalid_credential"
  /** The sending domain is not verified for this account. Configuration, not transience. */
  | "domain_unverified"
  /** Provider throttling. Retry with backoff. */
  | "rate_limited"
  /** The recipient address is malformed or refused. Retrying sends the same bad address. */
  | "invalid_recipient"
  /** The message itself was rejected (size, content). Retrying sends the same message. */
  | "invalid_message"
  /** Network, timeout, or provider 5xx. Retry. */
  | "transient";

const RETRYABLE: ReadonlySet<EmailFailureClassification> = new Set([
  "rate_limited",
  "transient",
]);

export class EmailDeliveryError extends Error {
  readonly classification: EmailFailureClassification;
  readonly statusCode: number | null;
  /** Provider error identifier, when one was supplied. Never the message. */
  readonly providerCode: string | null;

  constructor(
    classification: EmailFailureClassification,
    message: string,
    options?: { statusCode?: number | null; providerCode?: string | null },
  ) {
    super(message);
    this.name = "EmailDeliveryError";
    this.classification = classification;
    this.statusCode = options?.statusCode ?? null;
    this.providerCode = options?.providerCode ?? null;
    Object.setPrototypeOf(this, EmailDeliveryError.prototype);
  }

  get retryable(): boolean {
    return RETRYABLE.has(this.classification);
  }

  /**
   * True when the condition requires a human rather than time — the operator needs to know
   * now, not after the retries expire.
   */
  get requiresOperator(): boolean {
    return (
      this.classification === "invalid_credential" ||
      this.classification === "domain_unverified"
    );
  }
}

export function isEmailDeliveryError(error: unknown): error is EmailDeliveryError {
  return error instanceof EmailDeliveryError;
}
