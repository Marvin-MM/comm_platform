import type {
  ChallengeFaqRepository,
  ChallengePrizeRepository,
} from "../../domain/challenge/ports/ChallengeContentRepository";
import {
  ChallengeFaq,
  ChallengePrize,
} from "../../domain/challenge/entities/ChallengeContent";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

/**
 * Prizes and FAQ entries (§17.4).
 *
 * Unlike tracks or rounds, this content is editable at any point in the challenge lifecycle.
 * Correcting a typo in an FAQ answer while judging is under way is a legitimate and frequent
 * need, and the content is not an input to any rule — no phase gate applies. Anything that
 * *would* change the rules (a track, a deadline, a rubric) lives elsewhere and keeps its gate.
 *
 * Reads are unauthenticated by design: they serve the public challenge page. `can_view_challenge`
 * in RLS is what decides whether a row is visible, so a private challenge's prizes stay
 * private without the read path knowing anything about tenancy.
 */

const MAX_PRIZES = 50;
const MAX_FAQS = 100;

/** Both writers require the same organization capability; kept in one place so they cannot drift. */
async function assertCanManage(
  memberships: MembershipRepository,
  orgId: string,
  actorUserId: string,
  tx: Parameters<Parameters<UnitOfWork["run"]>[1]>[0],
): Promise<DomainError | null> {
  const actor = await memberships.findByOrgAndUser(orgId, actorUserId, tx);
  if (!capabilityPolicy.allows("challenge:manage", { orgMembership: actor })) {
    return new ForbiddenError("Admin role required");
  }
  return null;
}

export class ListChallengePrizesUseCase {
  constructor(
    private readonly prizes: ChallengePrizeRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: {
    viewerUserId: string | null;
    challengeId: string;
  }): Promise<Result<ReadonlyArray<ChallengePrize>, DomainError>> {
    return this.uow.run(
      { userId: input.viewerUserId, orgId: null, isSuperadmin: false },
      async (tx) => ok(await this.prizes.listByChallenge(input.challengeId, tx)),
    );
  }
}

export class UpsertChallengePrizeUseCase {
  constructor(
    private readonly prizes: ChallengePrizeRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    challengeId: string;
    /** Absent creates; present updates. */
    prizeId?: string | null;
    trackId?: string | null;
    rank?: number | null;
    title?: string | null;
    description?: string | null;
    valueLabel?: string | null;
    position?: number | null;
  }): Promise<Result<{ prizeId: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const denied = await assertCanManage(
          this.memberships,
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (denied) return err(denied);

        if (input.prizeId) {
          const existing = await this.prizes.findById(input.orgId, input.prizeId, tx);
          if (!existing) return err(new NotFoundError("Prize not found"));

          const title = input.title?.trim();
          if (title !== undefined && title.length === 0) {
            return err(new ValidationError("Prize title cannot be empty"));
          }
          if (input.rank != null && input.rank < 1) {
            return err(new ValidationError("Prize rank must be 1 or greater"));
          }

          await this.prizes.save(
            existing.withDetails(
              {
                ...(input.trackId !== undefined ? { trackId: input.trackId } : {}),
                ...(input.rank != null ? { rank: input.rank } : {}),
                ...(title !== undefined ? { title } : {}),
                ...(input.description !== undefined
                  ? { description: input.description }
                  : {}),
                ...(input.valueLabel !== undefined
                  ? { valueLabel: input.valueLabel }
                  : {}),
                ...(input.position != null ? { position: input.position } : {}),
              },
              now,
            ),
            tx,
          );
          return ok({ prizeId: existing.id });
        }

        const title = input.title?.trim();
        if (!title) return err(new ValidationError("Prize title is required"));
        const rank = input.rank ?? 1;
        if (rank < 1) return err(new ValidationError("Prize rank must be 1 or greater"));

        // Bounded so a compromised or careless admin cannot turn a public page into an
        // unbounded render.
        const existing = await this.prizes.listByChallenge(input.challengeId, tx);
        if (existing.length >= MAX_PRIZES) {
          return err(new ValidationError(`A challenge may list at most ${MAX_PRIZES} prizes`));
        }

        const prizeId = this.ids.generate();
        await this.prizes.save(
          ChallengePrize.create({
            id: prizeId,
            orgId: input.orgId,
            challengeId: input.challengeId,
            trackId: input.trackId ?? null,
            rank,
            title,
            description: input.description ?? null,
            valueLabel: input.valueLabel ?? null,
            position: input.position ?? existing.length,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        return ok({ prizeId });
      },
    );
  }
}

export class DeleteChallengePrizeUseCase {
  constructor(
    private readonly prizes: ChallengePrizeRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    prizeId: string;
  }): Promise<Result<{ deleted: boolean }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const denied = await assertCanManage(
          this.memberships,
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (denied) return err(denied);
        await this.prizes.delete(input.orgId, input.prizeId, tx);
        return ok({ deleted: true });
      },
    );
  }
}

export class ListChallengeFaqsUseCase {
  constructor(
    private readonly faqs: ChallengeFaqRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: {
    viewerUserId: string | null;
    challengeId: string;
  }): Promise<Result<ReadonlyArray<ChallengeFaq>, DomainError>> {
    return this.uow.run(
      { userId: input.viewerUserId, orgId: null, isSuperadmin: false },
      async (tx) => ok(await this.faqs.listByChallenge(input.challengeId, tx)),
    );
  }
}

export class UpsertChallengeFaqUseCase {
  constructor(
    private readonly faqs: ChallengeFaqRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    challengeId: string;
    faqId?: string | null;
    question?: string | null;
    answer?: string | null;
    position?: number | null;
  }): Promise<Result<{ faqId: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const denied = await assertCanManage(
          this.memberships,
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (denied) return err(denied);

        const question = input.question?.trim();
        const answer = input.answer?.trim();

        if (input.faqId) {
          const existing = await this.faqs.findById(input.orgId, input.faqId, tx);
          if (!existing) return err(new NotFoundError("FAQ entry not found"));
          if (question !== undefined && question.length === 0) {
            return err(new ValidationError("Question cannot be empty"));
          }
          if (answer !== undefined && answer.length === 0) {
            return err(new ValidationError("Answer cannot be empty"));
          }
          await this.faqs.save(
            existing.withDetails(
              {
                ...(question !== undefined ? { question } : {}),
                ...(answer !== undefined ? { answer } : {}),
                ...(input.position != null ? { position: input.position } : {}),
              },
              now,
            ),
            tx,
          );
          return ok({ faqId: existing.id });
        }

        if (!question) return err(new ValidationError("Question is required"));
        if (!answer) return err(new ValidationError("Answer is required"));

        const existing = await this.faqs.listByChallenge(input.challengeId, tx);
        if (existing.length >= MAX_FAQS) {
          return err(new ValidationError(`A challenge may list at most ${MAX_FAQS} FAQ entries`));
        }

        const faqId = this.ids.generate();
        await this.faqs.save(
          ChallengeFaq.create({
            id: faqId,
            orgId: input.orgId,
            challengeId: input.challengeId,
            question,
            answer,
            position: input.position ?? existing.length,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        return ok({ faqId });
      },
    );
  }
}

export class DeleteChallengeFaqUseCase {
  constructor(
    private readonly faqs: ChallengeFaqRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    faqId: string;
  }): Promise<Result<{ deleted: boolean }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const denied = await assertCanManage(
          this.memberships,
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (denied) return err(denied);
        await this.faqs.delete(input.orgId, input.faqId, tx);
        return ok({ deleted: true });
      },
    );
  }
}
