import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { ChallengeFaq, ChallengePrize } from "../entities/ChallengeContent";

/**
 * Reads are keyed by challenge alone, not by organization.
 *
 * A public visitor browsing a challenge has no organization context to supply, and RLS already
 * limits every row to challenges the caller can see (`can_view_challenge`). Requiring an
 * `orgId` here would push the caller into fetching one just to satisfy a signature, and a
 * caller-supplied tenant id in a read path is a habit worth not forming.
 *
 * Writes take `orgId` because they are authorised against a membership in that organization.
 */
export interface ChallengePrizeRepository {
  listByChallenge(
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengePrize>>;
  findById(orgId: string, id: string, tx?: Transaction): Promise<ChallengePrize | null>;
  save(prize: ChallengePrize, tx?: Transaction): Promise<void>;
  delete(orgId: string, id: string, tx?: Transaction): Promise<void>;
}

export interface ChallengeFaqRepository {
  listByChallenge(
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengeFaq>>;
  findById(orgId: string, id: string, tx?: Transaction): Promise<ChallengeFaq | null>;
  save(faq: ChallengeFaq, tx?: Transaction): Promise<void>;
  delete(orgId: string, id: string, tx?: Transaction): Promise<void>;
}
