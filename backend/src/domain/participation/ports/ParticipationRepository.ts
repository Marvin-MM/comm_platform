import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { ChallengeRegistration } from "../entities/ChallengeRegistration";
import type { ChallengeParticipant } from "../entities/ChallengeParticipant";

export interface ParticipationRepository {
  findRegistration(
    challengeId: string,
    userId: string,
    tx?: Transaction,
  ): Promise<ChallengeRegistration | null>;
  findRegistrationById(
    orgId: string,
    registrationId: string,
    tx?: Transaction,
  ): Promise<ChallengeRegistration | null>;
  saveRegistration(reg: ChallengeRegistration, tx?: Transaction): Promise<void>;
  listRegistrationsForChallenge(
    orgId: string,
    challengeId: string,
    status: string | null,
    limit: number,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengeRegistration>>;
  listRegistrationsForUser(
    userId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengeRegistration>>;

  findParticipant(
    challengeId: string,
    userId: string,
    tx?: Transaction,
  ): Promise<ChallengeParticipant | null>;
  saveParticipant(p: ChallengeParticipant, tx?: Transaction): Promise<void>;
  listParticipants(
    orgId: string,
    challengeId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<ChallengeParticipant>>;
}
