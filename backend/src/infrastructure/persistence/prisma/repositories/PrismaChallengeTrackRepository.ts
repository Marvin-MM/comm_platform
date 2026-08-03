import type { ChallengeTrackRepository } from "../../../../domain/challenge/ports/ChallengeTrackRepository";
import { ChallengeTrack } from "../../../../domain/challenge/entities/ChallengeTrack";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

function map(row: {
  id: string;
  orgId: string;
  challengeId: string;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}): ChallengeTrack {
  return ChallengeTrack.create(row);
}

export class PrismaChallengeTrackRepository implements ChallengeTrackRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async save(track: ChallengeTrack, tx?: Transaction): Promise<void> {
    const p = track.toProps();
    await this.db(tx).challengeTrack.upsert({
      where: { id: p.id },
      create: p,
      update: {
        name: p.name,
        description: p.description,
        updatedAt: p.updatedAt,
      },
    });
  }

  async findById(
    orgId: string,
    id: string,
    tx?: Transaction,
  ): Promise<ChallengeTrack | null> {
    const row = await this.db(tx).challengeTrack.findFirst({ where: { id, orgId } });
    return row ? map(row) : null;
  }

  async listByChallenge(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengeTrack>> {
    const rows = await this.db(tx).challengeTrack.findMany({
      where: { orgId, challengeId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map(map);
  }

  async delete(orgId: string, id: string, tx?: Transaction): Promise<void> {
    await this.db(tx).challengeTrack.deleteMany({ where: { id, orgId } });
  }
}
