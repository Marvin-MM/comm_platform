import type { ParticipationRepository } from "../../domain/participation/ports/ParticipationRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export class WithdrawRegistrationUseCase {
  constructor(
    private readonly participation: ParticipationRepository,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    challengeId: string;
  }): Promise<Result<{ ok: true }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: null,
        isSuperadmin: false,
      },
      async (tx) => {
        const reg = await this.participation.findRegistration(
          input.challengeId,
          input.actorUserId!,
          tx,
        );
        if (!reg) return err(new NotFoundError("Registration not found"));
        if (reg.status === "WITHDRAWN") {
          return ok({ ok: true as const }); // idempotent
        }
        if (reg.status === "REJECTED") {
          return err(new ConflictError("Rejected registration cannot be withdrawn"));
        }

        const withdrawn = reg.withWithdrawn(now);
        await this.participation.saveRegistration(withdrawn, tx);

        const participant = await this.participation.findParticipant(
          input.challengeId,
          input.actorUserId!,
          tx,
        );
        if (participant && participant.isActive) {
          await this.participation.saveParticipant(
            participant.withStatus("WITHDRAWN", now),
            tx,
          );
        }

        await this.events.publish(
          {
            type: "registration.withdrawn",
            occurredAt: now,
            orgId: reg.orgId,
            actorId: input.actorUserId,
            aggregateType: "ChallengeRegistration",
            aggregateId: reg.id,
            payload: { registrationId: reg.id, challengeId: input.challengeId },
          },
          tx,
        );

        return ok({ ok: true as const });
      },
    );
  }
}
