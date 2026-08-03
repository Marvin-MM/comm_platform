export interface EmailMessage {
  /** Provider-level retry deduplication key; never derived from recipient data. */
  readonly idempotencyKey?: string;
  readonly deliverySecretId?: string;
  readonly template?: string;
  readonly to: string;
  readonly subject: string;
  readonly html: string;
  readonly text?: string;
  readonly tags?: ReadonlyArray<{ name: string; value: string }>;
}

/**
 * Outbound email port. Application layer enqueues; infrastructure delivers via Resend.
 * Implementations must not be awaited on the request path for non-critical emails —
 * use the queue producer that implements this port or wraps it.
 */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}
