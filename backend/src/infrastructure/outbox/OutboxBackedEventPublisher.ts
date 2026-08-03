import type {
  DomainEvent,
  EventPublisher,
} from "../../domain/shared-kernel/ports/EventPublisher";
import type { OutboxWriter } from "../../domain/shared-kernel/ports/OutboxWriter";
import { OutboxEventTypes } from "../../domain/shared-kernel/ports/OutboxWriter";
import type { Transaction } from "../../domain/shared-kernel/ports/UnitOfWork";

/**
 * Writes domain events to the transactional outbox using the transaction owned by
 * the application use case.
 */
export class OutboxBackedEventPublisher implements EventPublisher {
  constructor(private readonly outbox: OutboxWriter) {}

  async publish(event: DomainEvent, tx: Transaction): Promise<void> {
    await this.publishMany([event], tx);
  }

  async publishMany(
    events: ReadonlyArray<DomainEvent>,
    tx: Transaction,
  ): Promise<void> {
    if (events.length === 0) return;

    for (const event of events) {
      await this.outbox.append(
        {
          eventType: OutboxEventTypes.DOMAIN_EVENT,
          aggregateType: event.aggregateType ?? event.type.split(".")[0] ?? "domain",
          aggregateId: event.aggregateId ?? null,
          orgId: event.orgId ?? null,
          actorUserId: event.actorId ?? null,
          deduplicationKey: event.deduplicationKey ?? null,
          correlationId: event.correlationId ?? null,
          occurredAt: event.occurredAt,
          payload: {
            type: event.type,
            occurredAt: event.occurredAt.toISOString(),
            payload: event.payload,
            orgId: event.orgId ?? null,
            actorId: event.actorId ?? null,
          },
        },
        tx,
      );
    }
  }
}
