import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { RegistrationDefinitionRepository } from "../../domain/participation/ports/RegistrationDefinitionRepository";
import {
  validateRegistrationFields,
  type RegistrationConfiguration,
  type RegistrationFieldDefinition,
} from "../../domain/participation/services/RegistrationDefinition";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  type DomainError,
} from "../../domain/shared-kernel/errors/DomainError";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import {
  OutboxEventTypes,
  type OutboxWriter,
} from "../../domain/shared-kernel/ports/OutboxWriter";
import { cacheInvalidation } from "../../shared/cache/cacheKeys";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export class GetRegistrationConfigurationUseCase {
  constructor(
    private readonly definitions: RegistrationDefinitionRepository,
    private readonly uow: UnitOfWork,
  ) {}

  execute(input: {
    readonly actorUserId: string | null;
    readonly challengeId: string;
  }): Promise<Result<RegistrationConfiguration, DomainError>> {
    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: null,
        isSuperadmin: false,
      },
      async (tx) => {
        const configuration = await this.definitions.findActive(
          input.challengeId,
          tx,
        );
        return configuration
          ? ok(configuration)
          : err(new NotFoundError("Registration configuration not found"));
      },
    );
  }
}

export class ConfigureRegistrationUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly memberships: MembershipRepository,
    private readonly definitions: RegistrationDefinitionRepository,
    private readonly audit: AuditLogWriter,
    private readonly outbox: OutboxWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly challengeId: string;
    readonly fields: ReadonlyArray<RegistrationFieldDefinition>;
    readonly eligibilityNotice?: string | null;
    readonly termsTitle: string;
    readonly termsContent: string;
  }): Promise<Result<RegistrationConfiguration, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const fieldIssues = validateRegistrationFields(input.fields);
    if (fieldIssues.length > 0) {
      return err(
        new ValidationError("Invalid registration form", { issues: fieldIssues }),
      );
    }
    const termsTitle = input.termsTitle.trim();
    const termsContent = input.termsContent.trim();
    if (termsTitle.length < 1 || termsTitle.length > 200) {
      return err(new ValidationError("Terms title must be 1 to 200 characters"));
    }
    if (termsContent.length < 1 || termsContent.length > 50_000) {
      return err(new ValidationError("Terms content must be 1 to 50000 characters"));
    }
    if ((input.eligibilityNotice?.length ?? 0) > 4_000) {
      return err(
        new ValidationError("Eligibility notice must not exceed 4000 characters"),
      );
    }

    const now = this.clock.now();
    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const [challenge, membership] = await Promise.all([
          this.challenges.findById(input.orgId, input.challengeId, tx),
          this.memberships.findByOrgAndUser(
            input.orgId,
            input.actorUserId!,
            tx,
          ),
        ]);
        if (!challenge) return err(new NotFoundError("Challenge not found"));
        if (
          !capabilityPolicy.allows("challenge:manage", {
            orgMembership: membership,
          })
        ) {
          return err(new ForbiddenError("Challenge management access denied"));
        }

        const configuration = await this.definitions.replaceActive(
          {
            orgId: input.orgId,
            challengeId: input.challengeId,
            fields: input.fields,
            eligibilityNotice: input.eligibilityNotice?.trim() || null,
            termsTitle,
            termsContent,
            actorUserId: input.actorUserId!,
            formId: this.ids.generate(),
            termsId: this.ids.generate(),
            at: now,
          },
          tx,
        );
        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "CHALLENGE_REGISTRATION_CONFIGURATION_ACTIVATED",
            entityType: "Challenge",
            entityId: input.challengeId,
            diff: {
              formVersion: configuration.form.versionNumber,
              termsVersion: configuration.terms.versionNumber,
              fieldKeys: configuration.form.fields.map((field) => field.key),
            },
            createdAt: now,
          }),
          tx,
        );
        await this.outbox.append(
          {
            eventType: OutboxEventTypes.CACHE_INVALIDATE,
            aggregateType: "Challenge",
            aggregateId: input.challengeId,
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            deduplicationKey:
              `cache.invalidate:registration-config:${input.challengeId}:` +
              `${configuration.form.versionNumber}:${configuration.terms.versionNumber}`,
            payload: {
              scope: "public",
              prefixes: [...cacheInvalidation.challengeChanged()],
              reason: "challenge.registration-configuration.updated",
              challengeId: input.challengeId,
            },
            occurredAt: now,
          },
          tx,
        );
        return ok(configuration);
      },
    );
  }
}
