import { err, ok, type Result } from "../../shared-kernel/result/Result";
import { ValidationError } from "../../shared-kernel/errors/DomainError";

export class PasswordHash {
  private constructor(readonly value: string) {}

  static fromHash(hash: string): Result<PasswordHash, ValidationError> {
    if (!hash || hash.length < 20) {
      return err(new ValidationError("Invalid password hash"));
    }
    return ok(new PasswordHash(hash));
  }

  static fromTrusted(hash: string): PasswordHash {
    return new PasswordHash(hash);
  }
}

export function assertPasswordStrength(plain: string): Result<void, ValidationError> {
  if (plain.length < 10) {
    return err(new ValidationError("Password must be at least 10 characters"));
  }
  if (plain.length > 1024) {
    return err(new ValidationError("Password must be at most 1024 characters"));
  }
  return ok(undefined);
}
