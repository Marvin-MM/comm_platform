import type {
  EmailDeliveryEventInput,
  EmailDeliveryEventStore,
} from "../../../../domain/shared-kernel/ports/EmailDeliveryEventStore";
import type { UnitOfWork } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import { asPrismaTx } from "../PrismaUnitOfWork";

export class PrismaEmailDeliveryEventStore implements EmailDeliveryEventStore {
  constructor(private readonly uow: UnitOfWork) {}

  async record(input: EmailDeliveryEventInput): Promise<boolean> {
    // The webhook has no user principal, so it runs as a system actor — which is exactly what
    // `email_delivery_events_insert` requires.
    return this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        // `createMany` with `skipDuplicates` makes the unique index the arbiter, so two
        // concurrent redeliveries of the same webhook cannot both insert. It also emits no
        // RETURNING clause, which matters because the SELECT policy is narrower than the
        // INSERT policy.
        const result = await asPrismaTx(tx).emailDeliveryEvent.createMany({
          data: [
            {
              id: input.id,
              providerEventId: input.providerEventId,
              eventType: input.eventType,
              providerEmailId: input.providerEmailId,
              recipientHash: input.recipientHash,
              occurredAt: input.occurredAt,
              payload: input.payload as object,
            },
          ],
          skipDuplicates: true,
        });
        return result.count === 1;
      },
    );
  }

  async listForRecipient(
    recipientHash: string,
    limit: number,
  ): Promise<ReadonlyArray<EmailDeliveryEventInput>> {
    return this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        const rows = await asPrismaTx(tx).emailDeliveryEvent.findMany({
          where: { recipientHash },
          orderBy: { occurredAt: "desc" },
          take: Math.min(Math.max(limit, 1), 100),
        });
        return rows.map((row) => ({
          id: row.id,
          providerEventId: row.providerEventId,
          eventType: row.eventType,
          providerEmailId: row.providerEmailId,
          recipientHash: row.recipientHash,
          occurredAt: row.occurredAt,
          payload: (row.payload ?? {}) as Record<string, unknown>,
        }));
      },
    );
  }
}
