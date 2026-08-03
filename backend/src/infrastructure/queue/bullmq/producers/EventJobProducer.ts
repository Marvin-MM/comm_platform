import { Queue } from "bullmq";
import type { ConnectionOptions } from "bullmq";
import type {
  DomainEvent,
  EventPublisher,
} from "../../../../domain/shared-kernel/ports/EventPublisher";

export const DOMAIN_EVENTS_QUEUE = "domain-events";

export class EventJobProducer implements EventPublisher {
  private readonly queue: Queue;

  constructor(connection: ConnectionOptions) {
    this.queue = new Queue(DOMAIN_EVENTS_QUEUE, {
      connection,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: "exponential", delay: 1000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    });
  }

  async publish(event: DomainEvent): Promise<void> {
    await this.queue.add(event.type, {
      type: event.type,
      occurredAt: event.occurredAt.toISOString(),
      payload: event.payload,
      orgId: event.orgId ?? null,
      actorId: event.actorId ?? null,
    });
  }

  async publishMany(events: ReadonlyArray<DomainEvent>): Promise<void> {
    if (events.length === 0) {
      return;
    }
    await this.queue.addBulk(
      events.map((event) => ({
        name: event.type,
        data: {
          type: event.type,
          occurredAt: event.occurredAt.toISOString(),
          payload: event.payload,
          orgId: event.orgId ?? null,
          actorId: event.actorId ?? null,
        },
      })),
    );
  }

  async close(): Promise<void> {
    await this.queue.close();
  }
}
