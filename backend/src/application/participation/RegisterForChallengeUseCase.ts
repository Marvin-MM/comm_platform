import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { ChallengeRoundRepository } from "../../domain/challenge/ports/ChallengeRoundRepository";
import type { ParticipationRepository } from "../../domain/participation/ports/ParticipationRepository";
import type { RegistrationDefinitionRepository } from "../../domain/participation/ports/RegistrationDefinitionRepository";
import { validateRegistrationAnswers } from "../../domain/participation/services/RegistrationDefinition";
import { ChallengeRegistration } from "../../domain/participation/entities/ChallengeRegistration";
import { ChallengeParticipant } from "../../domain/participation/entities/ChallengeParticipant";
import { phaseAllowsRegistration } from "../../domain/challenge/entities/ChallengePhase";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

/**
 * Authenticated users register for a challenge without becoming organization staff.
 */
export class RegisterForChallengeUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly rounds: ChallengeRoundRepository,
    private readonly participation: ParticipationRepository,
    private readonly definitions: RegistrationDefinitionRepository,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    challengeId: string;
    answers?: Readonly<Record<string, unknown>> | null;
    termsId: string;
    formVersionId: string;
  }): Promise<
    Result<
      { registrationId: string; status: string; participantId: string | null },
      DomainError
    >
  > {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: null,
        isSuperadmin: false,
      },
      async (tx) => {
        const challenge = await this.challenges.findByIdGlobal(input.challengeId, tx);
        if (!challenge) return err(new NotFoundError("Challenge not found"));

        if (challenge.administrativeStatus === "DRAFT") {
          return err(new ForbiddenError("Challenge is not published"));
        }
        if (
          challenge.administrativeStatus === "CANCELLED" ||
          challenge.administrativeStatus === "ARCHIVED"
        ) {
          return err(new PreconditionError("Challenge is not accepting registrations"));
        }
        if (challenge.registrationMode === "CLOSED") {
          return err(
            new PreconditionError("Registration is closed", {
              code: "REGISTRATION_CLOSED",
            }),
          );
        }
        if (challenge.registrationMode === "INVITE_ONLY") {
          return err(
            new ForbiddenError("This challenge is invite-only", {
              code: "REGISTRATION_CLOSED",
            }),
          );
        }

        const primary = await this.rounds.findPrimary(
          challenge.orgId,
          challenge.id,
          tx,
        );
        const phase = challenge.operationalPhase(now, primary);
        if (!phaseAllowsRegistration(phase)) {
          return err(
            new PreconditionError("Registration is not open for this challenge", {
              code: "REGISTRATION_CLOSED",
              phase,
            }),
          );
        }

        const configuration = await this.definitions.findActive(challenge.id, tx);
        if (
          !configuration ||
          configuration.form.id !== input.formVersionId ||
          configuration.terms.id !== input.termsId
        ) {
          return err(
            new ValidationError(
              "Registration form or terms changed; reload before submitting",
              { code: "VERSION_CONFLICT" },
            ),
          );
        }
        const answers = validateRegistrationAnswers(
          configuration.form.fields,
          input.answers ?? {},
        );
        if (!answers.ok) {
          return err(
            new ValidationError("Invalid registration answers", {
              issues: answers.issues,
            }),
          );
        }

        const existing = await this.participation.findRegistration(
          challenge.id,
          input.actorUserId!,
          tx,
        );
        if (
          existing &&
          !["WITHDRAWN", "DRAFT", "REJECTED"].includes(existing.status)
        ) {
          return err(
            new ConflictError("Already registered for this challenge", {
              code: "IDEMPOTENCY_CONFLICT",
              status: existing.status,
            }),
          );
        }

        const regId = existing?.id ?? this.ids.generate();
        let reg = ChallengeRegistration.create({
          id: regId,
          orgId: challenge.orgId,
          challengeId: challenge.id,
          userId: input.actorUserId!,
          status: "DRAFT",
          registrationAnswers: {},
          answersSchemaVersion: 1,
          eligibilityDecision: null,
          eligibilityReason: null,
          termsVersion: null,
          termsId: null,
          formVersionId: null,
          termsAcceptedAt: null,
          submittedAt: null,
          decidedAt: null,
          decidedByUserId: null,
          version: existing?.version ?? 1,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        });

        reg = reg.withSubmitted(
          answers.value,
          configuration.form.versionNumber,
          String(configuration.terms.versionNumber),
          configuration.terms.id,
          configuration.form.id,
          now,
        );

        if (challenge.registrationApprovalRequired) {
          reg = ChallengeRegistration.create({
            ...reg.toProps(),
            status: "UNDER_REVIEW",
            version: reg.version + 1,
            updatedAt: now,
          });
        } else {
          reg = reg.withDecision(
            "APPROVED",
            input.actorUserId!,
            "auto_approved",
            now,
          );
        }

        await this.participation.saveRegistration(reg, tx);

        let participantId: string | null = null;
        if (reg.status === "APPROVED") {
          const existingP = await this.participation.findParticipant(
            challenge.id,
            input.actorUserId!,
            tx,
          );
          if (existingP?.isActive) {
            participantId = existingP.id;
          } else {
            participantId = this.ids.generate();
            await this.participation.saveParticipant(
              ChallengeParticipant.create({
                id: participantId,
                orgId: challenge.orgId,
                challengeId: challenge.id,
                userId: input.actorUserId!,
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
            type: "registration.submitted",
            occurredAt: now,
            orgId: challenge.orgId,
            actorId: input.actorUserId,
            aggregateType: "ChallengeRegistration",
            aggregateId: reg.id,
            payload: {
              registrationId: reg.id,
              challengeId: challenge.id,
              status: reg.status,
              participantId,
            },
          },
          tx,
        );

        return ok({
          registrationId: reg.id,
          status: reg.status,
          participantId,
        });
      },
    );
  }
}
