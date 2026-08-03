import type { AnnouncementRepository } from "../../domain/announcement/ports/AnnouncementRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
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

export class UpdateAnnouncementUseCase {
  constructor(
    private readonly announcements: AnnouncementRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    announcementId: string;
    title?: string;
    body?: string;
  }): Promise<Result<{ announcementId: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    if (input.title !== undefined && input.title.trim().length < 2) {
      return err(new ValidationError("Title required"));
    }
    const now = this.clock.now();

    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const actor = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (!actor?.active) return err(new ForbiddenError("Org membership required"));

        const a = await this.announcements.findById(input.orgId, input.announcementId, tx);
        if (!a) return err(new NotFoundError("Announcement not found"));

        const canEdit = capabilityPolicy.allows("announcement:manage", {
          orgMembership: actor,
          ownsResource: a.authorId === input.actorUserId,
        });
        if (!canEdit) return err(new ForbiddenError("Author or admin required"));

        await this.announcements.save(
          a.withContent(
            input.title?.trim() ?? a.title,
            input.body ?? a.body,
            now,
          ),
          tx,
        );
        return ok({ announcementId: a.id });
      },
    );
  }
}

export class DeleteAnnouncementUseCase {
  constructor(
    private readonly announcements: AnnouncementRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    announcementId: string;
  }): Promise<Result<{ ok: true }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));

    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const actor = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (!actor?.active) return err(new ForbiddenError("Org membership required"));

        const a = await this.announcements.findById(input.orgId, input.announcementId, tx);
        if (!a) return err(new NotFoundError("Announcement not found"));

        const canDelete = capabilityPolicy.allows("announcement:manage", {
          orgMembership: actor,
          ownsResource: a.authorId === input.actorUserId,
        });
        if (!canDelete) return err(new ForbiddenError("Author or admin required"));

        await this.announcements.delete(input.orgId, input.announcementId, tx);
        return ok({ ok: true });
      },
    );
  }
}
