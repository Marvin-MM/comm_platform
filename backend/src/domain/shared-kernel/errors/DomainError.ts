export type DomainErrorCode =
  | "VALIDATION"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMIT"
  | "INVARIANT"
  | "PRECONDITION";

export abstract class DomainError extends Error {
  abstract readonly code: DomainErrorCode;
  readonly details?: Readonly<Record<string, unknown>>;

  constructor(message: string, details?: Readonly<Record<string, unknown>>) {
    super(message);
    this.name = new.target.name;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends DomainError {
  readonly code = "VALIDATION" as const;
}

export class UnauthorizedError extends DomainError {
  readonly code = "UNAUTHORIZED" as const;
}

export class ForbiddenError extends DomainError {
  readonly code = "FORBIDDEN" as const;
}

export class NotFoundError extends DomainError {
  readonly code = "NOT_FOUND" as const;
}

export class ConflictError extends DomainError {
  readonly code = "CONFLICT" as const;
}

export class RateLimitError extends DomainError {
  readonly code = "RATE_LIMIT" as const;
}

export class InvariantViolationError extends DomainError {
  readonly code = "INVARIANT" as const;
}

export class PreconditionError extends DomainError {
  readonly code = "PRECONDITION" as const;
}
