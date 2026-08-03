import type { CompromisedPasswordChecker } from "../../domain/identity/ports/CompromisedPasswordChecker";
import { assertPasswordStrength } from "../../domain/identity/value-objects/PasswordHash";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import { ValidationError } from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

/**
 * The single gate every password write goes through (§9.3): registration, password reset
 * completion, and authenticated password change. Combines the composition rules with the
 * compromised-credential check so the two can never drift apart between call sites.
 */
export class PasswordPolicy {
  constructor(private readonly breachChecker: CompromisedPasswordChecker) {}

  async assertAcceptable(plaintext: string): Promise<Result<void, DomainError>> {
    const strength = assertPasswordStrength(plaintext);
    if (!strength.ok) {
      return strength;
    }
    if (await this.breachChecker.isCompromised(plaintext)) {
      // Deliberately generic: the response must not confirm how or where the password was
      // seen, and must never echo the password back in the message.
      return err(
        new ValidationError(
          "This password appears in known breach corpora. Choose a different password.",
          { code: "PASSWORD_COMPROMISED" },
        ),
      );
    }
    return ok(undefined);
  }
}
