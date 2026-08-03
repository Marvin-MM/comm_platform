import type { SessionStore } from "../../domain/identity/ports/SessionStore";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import { UnauthorizedError } from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export class LogoutAllUseCase {
  constructor(private readonly sessions: SessionStore) {}

  async execute(userId: string | null): Promise<Result<{ ok: true }, DomainError>> {
    if (!userId) {
      return err(new UnauthorizedError("Not authenticated"));
    }
    await this.sessions.revokeAllForUser(userId);
    return ok({ ok: true });
  }
}
