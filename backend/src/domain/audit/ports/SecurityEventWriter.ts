import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";

export interface SecurityEventInput {
  readonly userId?: string | null;
  readonly orgId?: string | null;
  readonly eventType: string;
  readonly ipHash?: string | null;
  readonly userAgentHash?: string | null;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface SecurityEventWriter {
  append(input: SecurityEventInput, tx?: Transaction): Promise<void>;
}
