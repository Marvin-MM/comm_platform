import { describe, expect, test } from "bun:test";
import { OutboxBackedEventPublisher } from "../../../../src/infrastructure/outbox/OutboxBackedEventPublisher";
import type {
  OutboxAppendInput,
  OutboxWriter,
} from "../../../../src/domain/shared-kernel/ports/OutboxWriter";
import { OutboxEventTypes } from "../../../../src/domain/shared-kernel/ports/OutboxWriter";

class FakeOutbox implements OutboxWriter {
  readonly rows: OutboxAppendInput[] = [];
  async append(input: OutboxAppendInput): Promise<{ outboxId: string }> {
    this.rows.push(input);
    return { outboxId: `ob-${this.rows.length}` };
  }
}

describe("OutboxBackedEventPublisher", () => {
  test("writes domain.event envelope into outbox with same tx", async () => {
    const outbox = new FakeOutbox();
    const publisher = new OutboxBackedEventPublisher(outbox);
    const tx = {};
    await publisher.publish(
      {
        type: "announcement.created",
        occurredAt: new Date("2026-06-01T00:00:00Z"),
        orgId: "org-1",
        actorId: "user-1",
        payload: { title: "Hi" },
      },
      tx,
    );
    expect(outbox.rows).toHaveLength(1);
    expect(outbox.rows[0]!.eventType).toBe(OutboxEventTypes.DOMAIN_EVENT);
    expect((outbox.rows[0]!.payload as { type: string }).type).toBe(
      "announcement.created",
    );
  });
});
