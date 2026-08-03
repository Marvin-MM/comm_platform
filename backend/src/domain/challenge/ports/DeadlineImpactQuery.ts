import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";

export interface DeadlineImpactCounts {
  readonly activeParticipants: number;
  readonly draftSubmissions: number;
  readonly finalizedSubmissions: number;
}

/**
 * Counts used by the deadline-change confirmation (§21.3).
 *
 * A read-model port rather than three repository calls: the three counts are only ever needed
 * together, and pulling the participant, team and submission repositories into a preview path
 * would give it write-side dependencies it has no use for.
 */
export interface DeadlineImpactQuery {
  counts(challengeId: string, tx?: Transaction): Promise<DeadlineImpactCounts>;
}
