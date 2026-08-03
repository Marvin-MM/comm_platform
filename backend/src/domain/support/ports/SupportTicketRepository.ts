import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { SupportTicket } from "../entities/SupportTicket";

export interface SupportTicketRepository {
  save(ticket: SupportTicket, tx?: Transaction): Promise<void>;
  findById(id: string, tx?: Transaction): Promise<SupportTicket | null>;
  listByUser(userId: string, cursor: string | null, limit: number, tx?: Transaction): Promise<{ items: ReadonlyArray<SupportTicket>; nextCursor: string | null }>;
  listAll(cursor: string | null, limit: number, tx?: Transaction): Promise<{ items: ReadonlyArray<SupportTicket>; nextCursor: string | null }>;
}
