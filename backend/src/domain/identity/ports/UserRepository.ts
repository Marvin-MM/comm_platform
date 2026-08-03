import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type { User } from "../entities/User";
import type { Email } from "../value-objects/Email";
import type { OAuthProvider } from "../value-objects/OAuthIdentity";

/** A linked provider identity, as needed to reason about available login methods (§9.2). */
export interface LinkedOAuthAccount {
  readonly id: string;
  readonly provider: OAuthProvider;
  readonly providerUserId: string;
  readonly providerEmail: string | null;
  readonly createdAt: Date;
}

export interface UserRepository {
  findById(id: string, tx?: Transaction): Promise<User | null>;
  findByEmail(email: Email, tx?: Transaction): Promise<User | null>;
  findByOAuth(
    provider: OAuthProvider,
    providerUserId: string,
    tx?: Transaction,
  ): Promise<User | null>;
  save(user: User, tx?: Transaction): Promise<void>;
  linkOAuth(
    userId: string,
    provider: OAuthProvider,
    providerUserId: string,
    providerEmail: string | null,
    tx?: Transaction,
  ): Promise<void>;
  /**
   * Whether an address is free for `forUserId` to claim, considering both verified and
   * pending emails across all accounts.
   *
   * Distinct from `findByEmail` because RLS hides other users' rows: a direct lookup always
   * reports "available" and the conflict then surfaces only as a constraint violation. The
   * implementation must reveal a boolean and nothing more.
   */
  isEmailAvailable(
    email: Email,
    forUserId: string,
    tx?: Transaction,
  ): Promise<boolean>;
  /** Every provider identity linked to a user; drives the last-login-method guard. */
  listOAuthAccounts(
    userId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<LinkedOAuthAccount>>;
  /** Returns false when no matching link existed, so callers can stay idempotent. */
  unlinkOAuth(
    userId: string,
    provider: OAuthProvider,
    tx?: Transaction,
  ): Promise<boolean>;
}
