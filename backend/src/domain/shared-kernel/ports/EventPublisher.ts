import type { Transaction } from "./UnitOfWork";

export interface DomainEvent {
  readonly type: string;
  readonly occurredAt: Date;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly orgId?: string | null;
  readonly actorId?: string | null;
  readonly aggregateType?: string | null;
  readonly aggregateId?: string | null;
  readonly deduplicationKey?: string | null;
  readonly correlationId?: string | null;
}

/**
 * Domain side-effect publisher. Implementations write to the transactional outbox.
 * The caller must provide the use case transaction so the event commits atomically
 * with the corresponding business state.
 */
export interface EventPublisher {
  publish(event: DomainEvent, tx: Transaction): Promise<void>;
  publishMany(events: ReadonlyArray<DomainEvent>, tx: Transaction): Promise<void>;
}
