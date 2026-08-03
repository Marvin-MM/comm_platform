import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { ChallengeRound } from "../entities/ChallengeRound";

export interface ChallengeRoundRepository {
  save(round: ChallengeRound, tx?: Transaction): Promise<void>;
  listByChallenge(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengeRound>>;
  findPrimary(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ChallengeRound | null>;
  findById(
    orgId: string,
    roundId: string,
    tx?: Transaction,
  ): Promise<ChallengeRound | null>;
  updateIfVersion(
    round: ChallengeRound,
    expectedVersion: number,
    tx?: Transaction,
  ): Promise<boolean>;
  deleteIfVersion(
    orgId: string,
    roundId: string,
    expectedVersion: number,
    tx?: Transaction,
  ): Promise<boolean>;
}
