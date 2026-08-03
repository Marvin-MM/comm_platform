import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type {
  VerificationChallenge,
  VerificationPurpose,
} from "../entities/VerificationChallenge";
import type { PasswordResetGrant } from "../entities/PasswordResetGrant";

export interface VerificationChallengeRepository {
  save(challenge: VerificationChallenge, tx?: Transaction): Promise<void>;
  findById(id: string, tx?: Transaction): Promise<VerificationChallenge | null>;
  recordFailedAttempt(id: string, now: Date, tx?: Transaction): Promise<void>;
  consumeChallenge(id: string, now: Date, tx?: Transaction): Promise<boolean>;
  invalidateActiveFor(
    purpose: VerificationPurpose,
    normalizedEmail: string,
    now: Date,
    tx?: Transaction,
  ): Promise<void>;
  saveGrant(grant: PasswordResetGrant, tx?: Transaction): Promise<void>;
  findGrantByTokenDigest(
    tokenDigest: string,
    tx?: Transaction,
  ): Promise<PasswordResetGrant | null>;
  consumeGrantByTokenDigest(
    tokenDigest: string,
    now: Date,
    tx?: Transaction,
  ): Promise<{ userId: string } | null>;
  invalidateGrantsForUser(
    userId: string,
    now: Date,
    tx?: Transaction,
  ): Promise<void>;
}
