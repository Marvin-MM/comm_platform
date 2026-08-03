import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { ParticipationRepository } from "../../domain/participation/ports/ParticipationRepository";
import { ChallengeParticipant } from "../../domain/participation/entities/ChallengeParticipant";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export class DecideRegistrationUseCase {
  constructor(
    private readonly participation: ParticipationRepository,
    private readonly memberships: MembershipRepository,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    registrationId: string;
    decision: "APPROVED" | "REJECTED" | "WAITLISTED";
    reason?: string | null;
  }): Promise<Result<{ status: string; participantId: string | null }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    if (!["APPROVED", "REJECTED", "WAITLISTED"].includes(input.decision)) {
      return err(new ValidationError("Invalid decision"));
    }
    const now = this.clock.now();

    return this.uow.run(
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
          !capabilityPolicy.allows("challenge:manage", {
            orgMembership: actor,
          })
        ) {
          return err(new ForbiddenError("Organizer role required"));
        }

        const reg = await this.participation.findRegistrationById(
          input.orgId,
          input.registrationId,
          tx,
        );
        if (!reg) return err(new NotFoundError("Registration not found"));
        if (!["SUBMITTED", "UNDER_REVIEW", "WAITLISTED"].includes(reg.status)) {
          return err(
            new ConflictError(`Cannot decide registration in status ${reg.status}`),
          );
        }

        const decided = reg.withDecision(
          input.decision,
          input.actorUserId!,
          input.reason ?? null,
          now,
        );
        await this.participation.saveRegistration(decided, tx);

        let participantId: string | null = null;
        if (input.decision === "APPROVED") {
          const existing = await this.participation.findParticipant(
            reg.challengeId,
            reg.userId,
            tx,
          );
          if (existing) {
            participantId = existing.id;
            if (!existing.isActive) {
              await this.participation.saveParticipant(
                existing.withStatus("ACTIVE", now),
                tx,
              );
            }
          } else {
            participantId = this.ids.generate();
            await this.participation.saveParticipant(
              ChallengeParticipant.create({
                id: participantId,
                orgId: reg.orgId,
                challengeId: reg.challengeId,
                userId: reg.userId,
                registrationId: reg.id,
                status: "ACTIVE",
                joinedAt: now,
                disqualifiedAt: null,
                disqualificationReason: null,
                version: 1,
                createdAt: now,
                updatedAt: now,
              }),
              tx,
            );
          }
        }

        await this.events.publish(
          {
            type: "registration.decided",
            occurredAt: now,
            orgId: input.orgId,
            actorId: input.actorUserId,
            aggregateType: "ChallengeRegistration",
            aggregateId: reg.id,
            payload: {
              registrationId: reg.id,
              decision: input.decision,
              participantId,
              // Carried so notification fan-out can address the applicant without
              // re-reading the registration outside the transaction that decided it.
              userId: reg.userId,
              challengeId: reg.challengeId,
            },
          },
          tx,
        );

        return ok({ status: decided.status, participantId });
      },
    );
  }
}
