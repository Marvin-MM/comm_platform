import type { MatchmakingRepository } from "../../domain/team/ports/MatchmakingRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export class WithdrawMatchmakingListingUseCase {
  constructor(
    private readonly posts: MatchmakingRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    postId: string;
  }): Promise<Result<{ ok: true }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const post = await this.posts.findById(input.orgId, input.postId, tx);
        if (!post) return err(new NotFoundError("Listing not found"));

        const member = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (
          !capabilityPolicy.allows("matchmaking:manage", {
            orgMembership: member,
            ownsResource: post.authorId === input.actorUserId,
          })
        ) {
          return err(new ForbiddenError("Only listing owner or admin can withdraw"));
        }

        if (!post.active) return ok({ ok: true });
        await this.posts.save(post.withdraw(now), tx);
        return ok({ ok: true });
      },
    );
  }
}
