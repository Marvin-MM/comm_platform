import type {
  DeadlineImpactCounts,
  DeadlineImpactQuery,
} from "../../../../domain/challenge/ports/DeadlineImpactQuery";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

export class PrismaDeadlineImpactQuery implements DeadlineImpactQuery {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  /**
   * All three counts in one statement.
   *
   * Issued sequentially through Prisma these would be three round trips on the single pinned
   * connection of an interactive transaction — the shape that turned the `myWork` dashboard
   * into a 30-second timeout. `FILTER` computes the submission split in one pass rather than
   * scanning the table twice.
   */
  async counts(challengeId: string, tx?: Transaction): Promise<DeadlineImpactCounts> {
    const rows = await this.db(tx).$queryRaw<
      Array<{
        active_participants: bigint;
        draft_submissions: bigint;
        finalized_submissions: bigint;
      }>
    >`
      SELECT
        (SELECT count(*) FROM challenge_participants p
          WHERE p.challenge_id = ${challengeId}::uuid AND p.status = 'ACTIVE')
          AS active_participants,
        count(*) FILTER (WHERE s.status IN ('DRAFT', 'REOPENED')) AS draft_submissions,
        count(*) FILTER (WHERE s.status = 'SUBMITTED')            AS finalized_submissions
      FROM submissions s
      WHERE s.challenge_id = ${challengeId}::uuid
    `;

    const row = rows[0];
    return {
      // `count(*)` comes back as bigint; the caller and GraphQL both want a plain number, and
      // these are challenge-scale counts that cannot approach the safe-integer ceiling.
      activeParticipants: Number(row?.active_participants ?? 0),
      draftSubmissions: Number(row?.draft_submissions ?? 0),
      finalizedSubmissions: Number(row?.finalized_submissions ?? 0),
    };
  }
}
