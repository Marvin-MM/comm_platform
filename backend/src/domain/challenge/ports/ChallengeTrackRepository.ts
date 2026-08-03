import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { ChallengeTrack } from "../entities/ChallengeTrack";

export interface ChallengeTrackRepository {
  save(track: ChallengeTrack, tx?: Transaction): Promise<void>;
  findById(orgId: string, id: string, tx?: Transaction): Promise<ChallengeTrack | null>;
  listByChallenge(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengeTrack>>;
  delete(orgId: string, id: string, tx?: Transaction): Promise<void>;
}
