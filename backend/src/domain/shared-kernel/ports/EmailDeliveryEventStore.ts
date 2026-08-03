export interface EmailDeliveryEventInput {
  readonly id: string;
  /** Provider message id; the idempotency key for at-least-once webhook delivery. */
  readonly providerEventId: string;
  readonly eventType: string;
  readonly providerEmailId: string | null;
  /** One-way hash. The raw address is never persisted here (§20.1). */
  readonly recipientHash: string;
  readonly occurredAt: Date;
  readonly payload: Readonly<Record<string, unknown>>;
}

export interface EmailDeliveryEventStore {
  /**
   * Records a delivery event. Returns false when the provider event was already ingested,
   * so a redelivered webhook is a no-op rather than a duplicate row or an error.
   */
  record(input: EmailDeliveryEventInput): Promise<boolean>;
  /** Most recent events for a recipient hash. Used by support triage. */
  listForRecipient(
    recipientHash: string,
    limit: number,
  ): Promise<ReadonlyArray<EmailDeliveryEventInput>>;
}
