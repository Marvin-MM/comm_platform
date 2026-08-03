import type { PasswordHasher } from "../../domain/identity/ports/PasswordHasher";
import type { User } from "../../domain/identity/entities/User";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import { UnauthorizedError } from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

/**
 * Re-proves that the person at the keyboard is the account holder before a sensitive
 * identity change (§9.2 linking/unlinking, §10.8 email change).
 *
 * Two accepted proofs, in order of strength:
 *   1. The current password, when the account has one.
 *   2. A session that authenticated within the recent-auth window — the only option for
 *      OAuth-only accounts, which have no password to re-enter.
 */
export class RecentAuthGuard {
  constructor(
    private readonly hasher: PasswordHasher,
    private readonly windowSeconds: number,
  ) {}

  async assertRecentAuth(input: {
    user: User;
    currentPassword: string | null | undefined;
    sessionCreatedAt: Date | null;
    now: Date;
  }): Promise<Result<void, DomainError>> {
    if (input.user.passwordHash) {
      if (!input.currentPassword) {
        return err(
          new UnauthorizedError("Current password is required for this change", {
            code: "RECENT_AUTH_REQUIRED",
          }),
        );
      }
      const valid = await this.hasher.verify(
        input.currentPassword,
        input.user.passwordHash,
      );
      return valid
        ? ok(undefined)
        : err(new UnauthorizedError("Current password is incorrect"));
    }

    if (!input.sessionCreatedAt) {
      return err(
        new UnauthorizedError("Re-authentication is required for this change", {
          code: "RECENT_AUTH_REQUIRED",
        }),
      );
    }
    const ageSeconds =
      (input.now.getTime() - input.sessionCreatedAt.getTime()) / 1000;
    if (ageSeconds > this.windowSeconds) {
      return err(
        new UnauthorizedError("Sign in again to make this change", {
          code: "RECENT_AUTH_REQUIRED",
        }),
      );
    }
    return ok(undefined);
  }
}
