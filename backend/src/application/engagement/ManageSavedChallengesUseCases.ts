import type {
  SavedChallengeEntry,
  SavedChallengeRepository,
} from "../../domain/engagement/ports/SavedChallengeRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  NotFoundError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

/**
 * Saved challenges (§15.2 Discover).
 *
 * Visibility is enforced twice and on purpose. The RLS `WITH CHECK` on `saved_challenges`
 * requires `can_view_challenge`, so a save of an invisible challenge is refused by the
 * database; the use case does not attempt to pre-check it, because a pre-check would be a
 * second, drifting copy of that rule. What the use case does is translate the refusal into
 * `NOT_FOUND` rather than a privilege error — telling an anonymous prober that a challenge
 * exists but is forbidden is itself a disclosure.
 */

export class ListSavedChallengesUseCase {
  constructor(
    private readonly saved: SavedChallengeRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: {
    userId: string | null;
    after?: string | null;
    first?: number | null;
  }): Promise<
    Result<
      { items: ReadonlyArray<SavedChallengeEntry>; nextCursor: string | null },
      DomainError
    >
  > {
    if (!input.userId) return err(new UnauthorizedError("Not authenticated"));
    const first = Math.min(Math.max(input.first ?? 20, 1), 50);
    return this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      async (tx) =>
        ok(
          await this.saved.listForUser(
            input.userId!,
            { after: input.after ?? null, first },
            tx,
          ),
        ),
    );
  }
}

export class SaveChallengeUseCase {
  constructor(
    private readonly saved: SavedChallengeRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    userId: string | null;
    challengeId: string;
  }): Promise<Result<{ saved: true }, DomainError>> {
    if (!input.userId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();
    const id = this.ids.generate();

    return this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      async (tx) => {
        try {
          await this.saved.save(id, input.userId!, input.challengeId, now, tx);
        } catch {
          // The only way the insert fails once duplicates are skipped is the policy's
          // `can_view_challenge` check. Report it as absence: a challenge the caller cannot
          // see must not be confirmed to exist.
          return err(new NotFoundError("Challenge not found"));
        }
        return ok({ saved: true as const });
      },
    );
  }
}

export class UnsaveChallengeUseCase {
  constructor(
    private readonly saved: SavedChallengeRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: {
    userId: string | null;
    challengeId: string;
  }): Promise<Result<{ removed: boolean }, DomainError>> {
    if (!input.userId) return err(new UnauthorizedError("Not authenticated"));
    return this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      async (tx) =>
        // Removing something that was not saved is success, not an error — the caller's
        // intent ("this should not be saved") is satisfied either way, and reporting a
        // failure would make an unsave button flicker an error on a double click.
        ok({ removed: await this.saved.remove(input.userId!, input.challengeId, tx) }),
    );
  }
}
