import type { AnnouncementRepository } from "../../domain/announcement/ports/AnnouncementRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { QuotaEnforcer } from "../../domain/shared-kernel/ports/QuotaEnforcer";
import { Announcement } from "../../domain/announcement/entities/Announcement";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export class CreateAnnouncementUseCase {
  constructor(
    private readonly announcements: AnnouncementRepository,
    private readonly memberships: MembershipRepository,
    private readonly quotas: QuotaEnforcer,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    challengeId?: string | null;
    title: string;
    body: string;
  }): Promise<Result<{ announcementId: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    if (input.title.trim().length < 2) {
      return err(new ValidationError("Title required"));
    }
    const now = this.clock.now();
    const id = this.ids.generate();

    const result = await this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const actor = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (
          !capabilityPolicy.allows("announcement:create", {
            orgMembership: actor,
          })
        ) {
          return err(new ForbiddenError("Admin role required"));
        }
        const quota = await this.quotas.assertWithinLimit(
          { resource: "announcements_per_org_day", orgId: input.orgId },
          tx,
        );
        if (!quota.ok) return quota;
        await this.announcements.save(
          Announcement.create({
            id,
            orgId: input.orgId,
            challengeId: input.challengeId ?? null,
            authorId: input.actorUserId!,
            title: input.title.trim(),
            body: input.body,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        // Outbox in same transaction as business write (no dual-write)
        await this.events.publish(
          {
            type: "announcement.created",
            occurredAt: now,
            orgId: input.orgId,
            actorId: input.actorUserId,
            aggregateType: "Announcement",
            aggregateId: id,
            payload: {
              announcementId: id,
              challengeId: input.challengeId ?? null,
              title: input.title.trim(),
            },
          },
          tx,
        );
        return ok({ announcementId: id });
      },
    );

    return result;
  }
}
