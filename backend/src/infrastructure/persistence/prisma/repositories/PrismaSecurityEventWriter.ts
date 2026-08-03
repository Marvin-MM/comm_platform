import type {
  SecurityEventInput,
  SecurityEventWriter,
} from "../../../../domain/audit/ports/SecurityEventWriter";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { IdGenerator } from "../../../../domain/shared-kernel/ports/IdGenerator";
import type { Clock } from "../../../../domain/shared-kernel/ports/Clock";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

export class PrismaSecurityEventWriter implements SecurityEventWriter {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async append(input: SecurityEventInput, tx?: Transaction): Promise<void> {
    // Never persist secrets in metadata
    const metadata = { ...(input.metadata ?? {}) };
    for (const k of Object.keys(metadata)) {
      if (/password|token|code|secret|authorization/i.test(k)) {
        delete metadata[k];
      }
    }

    // `createMany` rather than `create`: `create` compiles to `INSERT ... RETURNING`, and
    // Postgres also evaluates the SELECT policy against the returned row.
    // `security_events_select` admits only the subject or support staff — deliberately no
    // system-actor branch — so a worker-initiated append about another user would fail on
    // the read-back despite the write being authorized. No RETURNING, no read-back.
    await this.db(tx).securityEvent.createMany({
      data: [
        {
          id: this.ids.generate(),
          userId: input.userId ?? null,
          orgId: input.orgId ?? null,
          eventType: input.eventType,
          ipHash: input.ipHash ?? null,
          userAgentHash: input.userAgentHash ?? null,
          metadata: metadata as object,
          createdAt: this.clock.now(),
        },
      ],
    });
  }
}
