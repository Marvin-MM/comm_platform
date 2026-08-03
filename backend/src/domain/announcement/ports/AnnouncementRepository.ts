import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { Announcement } from "../entities/Announcement";

export interface AnnouncementRepository {
  save(a: Announcement, tx?: Transaction): Promise<void>;
  findById(orgId: string, id: string, tx?: Transaction): Promise<Announcement | null>;
  delete(orgId: string, id: string, tx?: Transaction): Promise<void>;
  list(orgId: string, challengeId: string | null, cursor: string | null, limit: number, tx?: Transaction): Promise<{ items: ReadonlyArray<Announcement>; nextCursor: string | null }>;
}
