import type { SessionStore } from "../../domain/identity/ports/SessionStore";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import { UnauthorizedError } from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export class LogoutUseCase {
  constructor(private readonly sessions: SessionStore) {}

  async execute(sessionId: string | null): Promise<Result<{ ok: true }, DomainError>> {
    if (!sessionId) {
      return err(new UnauthorizedError("Not authenticated"));
    }
    await this.sessions.revoke(sessionId);
    return ok({ ok: true });
  }
}
