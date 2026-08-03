import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { ResultSnapshot } from "../entities/ResultSnapshot";

export interface ResultSnapshotRepository {
  nextVersionNumber(challengeId: string, tx?: Transaction): Promise<number>;
  save(snapshot: ResultSnapshot, tx?: Transaction): Promise<void>;
  /** Mark all currently PUBLISHED snapshots for the challenge as SUPERSEDED. */
  supersedePublished(challengeId: string, tx?: Transaction): Promise<void>;
  findPublished(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ResultSnapshot | null>;
  findById(
    orgId: string,
    id: string,
    tx?: Transaction,
  ): Promise<ResultSnapshot | null>;
  listVersions(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ResultSnapshot>>;
}
