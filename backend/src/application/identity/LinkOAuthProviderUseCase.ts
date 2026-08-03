import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { OAuthUserProfile } from "../../domain/identity/ports/OAuthProvider";
import type { OAuthProvider } from "../../domain/identity/value-objects/OAuthIdentity";
import type { SecurityEventWriter } from "../../domain/audit/ports/SecurityEventWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ConflictError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import type { RecentAuthGuard } from "./RecentAuthGuard";

export interface LinkOAuthProviderInput {
  readonly userId: string;
  readonly profile: OAuthUserProfile;
  readonly ipHash: string | null;
  readonly userAgentHash: string | null;
}

/**
 * Attaches a provider identity to the *already authenticated* user (§9.2).
 *
 * This is the deliberate counterpart to `CompleteOAuthLoginUseCase`, which refuses to link
 * by matching email address. Trust comes from the live session plus the recent-auth proof
 * taken when the link was initiated — never from an address the provider asserts.
 */
export class LinkOAuthProviderUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly securityEvents: SecurityEventWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(
    input: LinkOAuthProviderInput,
  ): Promise<Result<{ provider: OAuthProvider }, DomainError>> {
    const { profile } = input;
    if (!profile.providerUserId) {
      return err(new ValidationError("Invalid OAuth profile"));
    }
    void this.clock;

    return this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      async (tx) => {
        const user = await this.users.findById(input.userId, tx);
        if (!user) return err(new NotFoundError("User not found"));

        const owner = await this.users.findByOAuth(
          profile.provider,
          profile.providerUserId,
          tx,
        );
        if (owner && owner.id !== user.id) {
          // Silently re-pointing the identity would hand this user another account's
          // login method, so refuse and let the operator resolve it.
          return err(
            new ConflictError(
              "That provider identity is already linked to a different account",
              { code: "OAUTH_IDENTITY_TAKEN" },
            ),
          );
        }

        const existing = await this.users.listOAuthAccounts(user.id, tx);
        const sameProvider = existing.find(
          (account) => account.provider === profile.provider,
        );
        if (sameProvider && sameProvider.providerUserId !== profile.providerUserId) {
          return err(
            new PreconditionError(
              "A different identity from this provider is already linked. Unlink it first.",
              { code: "OAUTH_PROVIDER_ALREADY_LINKED" },
            ),
          );
        }

        await this.users.linkOAuth(
          user.id,
          profile.provider,
          profile.providerUserId,
          profile.email,
          tx,
        );
        await this.securityEvents.append(
          {
            userId: user.id,
            eventType: "auth.oauth.linked",
            ipHash: input.ipHash,
            userAgentHash: input.userAgentHash,
            // Provider only. Neither the provider user id nor the provider email is
            // recorded: both are third-party identifiers with no audit value here.
            metadata: { provider: profile.provider },
          },
          tx,
        );
        return ok({ provider: profile.provider });
      },
    );
  }
}

export interface UnlinkOAuthProviderInput {
  readonly userId: string | null;
  readonly provider: OAuthProvider;
  readonly currentPassword: string | null;
  readonly sessionCreatedAt: Date | null;
  readonly ipHash: string | null;
  readonly userAgentHash: string | null;
}

/**
 * Detaches a provider identity (§9.2), refusing to strand the account without a way in.
 */
export class UnlinkOAuthProviderUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly securityEvents: SecurityEventWriter,
    private readonly recentAuth: RecentAuthGuard,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(
    input: UnlinkOAuthProviderInput,
  ): Promise<Result<{ provider: OAuthProvider }, DomainError>> {
    if (!input.userId) {
      return err(new UnauthorizedError("Authentication required"));
    }
    const now = this.clock.now();
    const context = { userId: input.userId, orgId: null, isSuperadmin: false } as const;

    const user = await this.uow.run(context, (tx) =>
      this.users.findById(input.userId!, tx),
    );
    if (!user) return err(new NotFoundError("User not found"));

    const proof = await this.recentAuth.assertRecentAuth({
      user,
      currentPassword: input.currentPassword,
      sessionCreatedAt: input.sessionCreatedAt,
      now,
    });
    if (!proof.ok) return proof;

    return this.uow.run(context, async (tx) => {
      const linked = await this.users.listOAuthAccounts(input.userId!, tx);
      if (!linked.some((account) => account.provider === input.provider)) {
        return err(
          new NotFoundError("That provider is not linked to this account", {
            code: "OAUTH_PROVIDER_NOT_LINKED",
          }),
        );
      }

      // The last usable login method may not be removed. A password credential counts as
      // one; so does any other linked provider.
      const remainingProviders = linked.filter(
        (account) => account.provider !== input.provider,
      ).length;
      if (user.passwordHash === null && remainingProviders === 0) {
        return err(
          new PreconditionError(
            "Set a password before unlinking your only sign-in method",
            { code: "LAST_LOGIN_METHOD" },
          ),
        );
      }

      const removed = await this.users.unlinkOAuth(input.userId!, input.provider, tx);
      if (!removed) {
        // Lost a race with a concurrent unlink; the desired end state already holds.
        return err(
          new NotFoundError("That provider is not linked to this account", {
            code: "OAUTH_PROVIDER_NOT_LINKED",
          }),
        );
      }

      await this.securityEvents.append(
        {
          userId: input.userId,
          eventType: "auth.oauth.unlinked",
          ipHash: input.ipHash,
          userAgentHash: input.userAgentHash,
          metadata: {
            provider: input.provider,
            remainingProviders,
            hasPasswordCredential: user.passwordHash !== null,
          },
        },
        tx,
      );
      return ok({ provider: input.provider });
    });
  }
}
