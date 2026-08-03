import type { Transaction } from "./UnitOfWork";

/**
 * Transactional outbox — must be written in the same DB transaction as business state.
 * Never call BullMQ / network from application use cases.
 */
export interface OutboxAppendInput {
  readonly eventType: string;
  readonly aggregateType?: string | null;
  readonly aggregateId?: string | null;
  readonly orgId?: string | null;
  readonly actorUserId?: string | null;
  readonly payload: Readonly<Record<string, unknown>>;
  /** Unique key for at-least-once friendly dedupe (optional) */
  readonly deduplicationKey?: string | null;
  readonly correlationId?: string | null;
  readonly causationId?: string | null;
  readonly schemaVersion?: number;
  readonly availableAt?: Date;
  readonly occurredAt?: Date;
}

export interface OutboxWriter {
  append(input: OutboxAppendInput, tx: Transaction): Promise<{ outboxId: string }>;
}

/** Well-known outbox event types routed by the dispatcher */
export const OutboxEventTypes = {
  EMAIL_SEND: "email.send",
  DOMAIN_EVENT: "domain.event",
  CHALLENGE_SCHEDULE_BOUNDARY: "challenge.schedule.boundary",
  CACHE_INVALIDATE: "cache.invalidate",
  MEDIA_CLEANUP_REQUESTED: "media.cleanup.requested",
} as const;
