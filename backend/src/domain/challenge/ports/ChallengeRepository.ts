import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { Challenge } from "../entities/Challenge";
import type { ChallengeAdminStatus } from "../entities/ChallengePhase";

export interface ChallengeListFilter {
  readonly orgId?: string;
  readonly administrativeStatus?: ChallengeAdminStatus;
  readonly visibility?: "PUBLIC" | "PRIVATE";
  readonly search?: string;
  readonly tag?: string;
  readonly tagsAny?: ReadonlyArray<string>;
  readonly startsAfter?: Date;
  readonly startsBefore?: Date;
  readonly endsAfter?: Date;
  readonly endsBefore?: Date;
  readonly registrationOpenOnly?: boolean;
  readonly submissionsOpenOnly?: boolean;
  readonly now?: Date;
  readonly cursor?: string | null;
  readonly limit: number;
}

export interface ChallengeRepository {
  findById(orgId: string, id: string, tx?: Transaction): Promise<Challenge | null>;
  findByIdForUpdate(orgId: string, id: string, tx?: Transaction): Promise<Challenge | null>;
  findByIdGlobal(id: string, tx?: Transaction): Promise<Challenge | null>;
  /**
   * Batch counterpart to `findByIdGlobal`, for hydrating a list of references in one round
   * trip. Rows the caller cannot see are simply absent from the result — RLS decides, and the
   * caller must treat a missing id as "not visible" rather than as an error.
   */
  findManyByIdsGlobal(
    ids: ReadonlyArray<string>,
    tx?: Transaction,
  ): Promise<ReadonlyArray<Challenge>>;
  findBySlug(orgId: string, slug: string, tx?: Transaction): Promise<Challenge | null>;
  save(challenge: Challenge, tx?: Transaction): Promise<void>;
  /**
   * Optimistic concurrency update for deadline push. Returns false on version mismatch.
   */
  updateIfVersion(
    challenge: Challenge,
    expectedVersion: number,
    tx?: Transaction,
  ): Promise<boolean>;
  list(filter: ChallengeListFilter, tx?: Transaction): Promise<{
    items: ReadonlyArray<Challenge>;
    nextCursor: string | null;
  }>;
}
