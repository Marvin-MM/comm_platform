import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type {
  Submission,
  SubmissionAsset,
  SubmissionRevision,
} from "../entities/Submission";

export interface SubmissionRepository {
  findById(orgId: string, id: string, tx?: Transaction): Promise<Submission | null>;
  findByTeam(challengeId: string, teamId: string, tx?: Transaction): Promise<Submission | null>;
  save(submission: Submission, tx?: Transaction): Promise<void>;
  saveRevision(revision: SubmissionRevision, tx?: Transaction): Promise<void>;
  findRevision(
    orgId: string,
    submissionId: string,
    revisionNumber?: number | null,
    tx?: Transaction,
  ): Promise<SubmissionRevision | null>;
  listByChallenge(orgId: string, challengeId: string, cursor: string | null, limit: number, tx?: Transaction): Promise<{ items: ReadonlyArray<Submission>; nextCursor: string | null }>;
  countAssets(submissionId: string, tx?: Transaction): Promise<number>;
  saveAsset(asset: SubmissionAsset, tx?: Transaction): Promise<void>;
  trySaveAssetWithinLimit(
    asset: SubmissionAsset,
    maxAssets: number,
    tx: Transaction,
  ): Promise<boolean>;
  findAsset(orgId: string, assetId: string, tx?: Transaction): Promise<SubmissionAsset | null>;
  deleteAsset(orgId: string, assetId: string, tx?: Transaction): Promise<void>;
  listAssets(submissionId: string, tx?: Transaction): Promise<ReadonlyArray<SubmissionAsset>>;
}
