import { err, ok, type Result } from "../../shared-kernel/result/Result";
import { ValidationError } from "../../shared-kernel/errors/DomainError";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class Email {
  private constructor(readonly value: string) {}

  static create(raw: string): Result<Email, ValidationError> {
    const normalized = raw.trim().toLowerCase();
    if (normalized.length === 0 || normalized.length > 320) {
      return err(new ValidationError("Email must be between 1 and 320 characters"));
    }
    if (!EMAIL_RE.test(normalized)) {
      return err(new ValidationError("Invalid email format"));
    }
    return ok(new Email(normalized));
  }

  static fromTrusted(normalized: string): Email {
    return new Email(normalized);
  }

  equals(other: Email): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
