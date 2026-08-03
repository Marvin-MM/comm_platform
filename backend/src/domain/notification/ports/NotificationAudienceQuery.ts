import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";

/**
 * Resolves who should be told about an event.
 *
 * A port rather than a repository method because the audience for a notification is a
 * read-model question — "which users are approved participants of this challenge" — that spans
 * several aggregates and must not pull their repositories into the fan-out path.
 *
 * Every method is bounded. An announcement on a challenge with fifty thousand registrants must
 * not materialise fifty thousand ids in memory to write fifty thousand rows in one
 * transaction; callers page through instead.
 */
export interface NotificationAudienceQuery {
  /** Approved, non-withdrawn participants of a challenge. */
  challengeParticipantIds(
    challengeId: string,
    options: { after?: string | null; limit: number },
    tx?: Transaction,
  ): Promise<ReadonlyArray<string>>;

  /** Active members of an organization. */
  organizationMemberIds(
    orgId: string,
    options: { after?: string | null; limit: number },
    tx?: Transaction,
  ): Promise<ReadonlyArray<string>>;

  /** Active members of a team. */
  teamMemberIds(teamId: string, tx?: Transaction): Promise<ReadonlyArray<string>>;

  /** Judges holding a live assignment on a challenge. */
  challengeJudgeIds(challengeId: string, tx?: Transaction): Promise<ReadonlyArray<string>>;
}
