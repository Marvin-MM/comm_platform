import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { Org, OrgStatus } from "../entities/Org";

export interface OrgListFilter {
  readonly status?: OrgStatus;
  readonly visibility?: "PUBLIC" | "PRIVATE";
  readonly search?: string;
  readonly cursor?: string | null;
  readonly limit: number;
}

export interface CursorPage<T> {
  readonly items: ReadonlyArray<T>;
  readonly nextCursor: string | null;
}

export interface OrgRepository {
  findById(id: string, tx?: Transaction): Promise<Org | null>;
  findBySlug(slug: string, tx?: Transaction): Promise<Org | null>;
  /**
   * Batch counterpart to `findById`, for labelling a list of memberships in one round trip.
   * Rows the caller cannot see are simply absent — RLS decides, and a missing id means
   * "not visible", not an error.
   */
  findManyByIds(ids: ReadonlyArray<string>, tx?: Transaction): Promise<ReadonlyArray<Org>>;
  save(org: Org, tx?: Transaction): Promise<void>;
  /**
   * Conditional status update for idempotent activation/suspension.
   * Returns true if a row was updated.
   */
  updateStatusIf(
    id: string,
    expectedStatuses: ReadonlyArray<OrgStatus>,
    next: OrgStatus,
    reason: string | null,
    updatedAt: Date,
    tx?: Transaction,
  ): Promise<boolean>;
  /**
   * Revokes standing access after closure (§20.3): active and invited memberships move to
   * REMOVED and unredeemed invitations are voided. Rows are retained, not deleted — audit
   * entries and rosters reference them — so this changes authorization, not history.
   * Returns the number of memberships revoked.
   */
  revokeAccessOnClosure(
    orgId: string,
    at: Date,
    tx: Transaction,
  ): Promise<number>;
  listPublic(filter: OrgListFilter, tx?: Transaction): Promise<CursorPage<Org>>;
  listByStatus(
    status: OrgStatus,
    cursor: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<CursorPage<Org>>;
}
