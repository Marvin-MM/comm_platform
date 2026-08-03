import type {
  OutboxAppendInput,
  OutboxWriter,
} from "../../../../domain/shared-kernel/ports/OutboxWriter";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { IdGenerator } from "../../../../domain/shared-kernel/ports/IdGenerator";
import type { Clock } from "../../../../domain/shared-kernel/ports/Clock";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";
import { validateOutboxPayload } from "../../../outbox/validateOutboxPayload";

export class PrismaOutboxWriter implements OutboxWriter {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async append(
    input: OutboxAppendInput,
    tx: Transaction,
  ): Promise<{ outboxId: string }> {
    const id = this.ids.generate();
    const now = this.clock.now();
    const occurredAt = input.occurredAt ?? now;
    const payload = validateOutboxPayload(input.eventType, input.payload);

    const event = {
      id,
      eventType: input.eventType,
      aggregateType: input.aggregateType ?? null,
      aggregateId: input.aggregateId ?? null,
      orgId: input.orgId ?? null,
      actorUserId: input.actorUserId ?? null,
      payload,
      schemaVersion: input.schemaVersion ?? 1,
      deduplicationKey: input.deduplicationKey ?? null,
      correlationId: input.correlationId ?? null,
      causationId: input.causationId ?? null,
      occurredAt: occurredAt.toISOString(),
      availableAt: (input.availableAt ?? now).toISOString(),
      createdAt: now.toISOString(),
    };
    const rows = await this.db(tx).$queryRaw<Array<{ id: string }>>`
      SELECT app_security.append_outbox_event(
        ${JSON.stringify(event)}::jsonb
      ) AS id
    `;
    return { outboxId: rows[0]?.id ?? id };
  }
}
