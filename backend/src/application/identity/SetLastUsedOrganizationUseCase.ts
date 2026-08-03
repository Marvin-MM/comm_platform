import type { SessionStore } from "../../domain/identity/ports/SessionStore";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { Session } from "../../domain/identity/entities/Session";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export interface SetLastUsedOrganizationInput {
  readonly sessionId: string | null;
  readonly userId: string | null;
  readonly orgId: string;
  readonly slidingTtlSeconds: number;
}

export class SetLastUsedOrganizationUseCase {
  constructor(
    private readonly sessions: SessionStore,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(
    input: SetLastUsedOrganizationInput,
  ): Promise<Result<Session, DomainError>> {
    if (!input.sessionId || !input.userId) {
      return err(new UnauthorizedError("Not authenticated"));
    }

    // Bind RLS user/org vars so membership is visible under FORCE RLS
    const membership = await this.uow.run(
      {
        userId: input.userId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => this.memberships.findByOrgAndUser(input.orgId, input.userId!, tx),
    );
    if (!membership || !membership.active) {
      return err(new ForbiddenError("Not a member of this organization"));
    }

    const session = await this.sessions.get(input.sessionId);
    if (!session || session.isExpired(this.clock.now())) {
      return err(new UnauthorizedError("Session expired"));
    }

    const now = this.clock.now();
    const updated = session.withLastUsedOrg(input.orgId, now).touch(
      now,
      input.slidingTtlSeconds * 1000,
    );
    await this.sessions.save(updated);
    return ok(updated);
  }
}
