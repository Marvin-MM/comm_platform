import type { InvitationRepository } from "../../domain/invitation/ports/InvitationRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { OrgRepository } from "../../domain/organization/ports/OrgRepository";
import { DirectInvitation } from "../../domain/invitation/entities/DirectInvitation";
import type { InviteRole } from "../../domain/invitation/entities/InvitationCode";
import { Email } from "../../domain/identity/value-objects/Email";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { EmailDeliverySecretStore } from "../../domain/shared-kernel/ports/EmailDeliverySecretStore";
import {
  OutboxEventTypes,
  type OutboxWriter,
} from "../../domain/shared-kernel/ports/OutboxWriter";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  PreconditionError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";
import { generateSecureToken, hashToken } from "../../shared/crypto/tokenHash";

export interface SendDirectInvitationInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly email: string;
  readonly role?: InviteRole;
  readonly appUrl: string;
}

/**
 * Policy: accept requires authenticated user's verified email to match invite email.
 */
export class SendDirectInvitationUseCase {
  constructor(
    private readonly invitations: InvitationRepository,
    private readonly memberships: MembershipRepository,
    private readonly orgs: OrgRepository,
    private readonly deliverySecrets: EmailDeliverySecretStore,
    private readonly outbox: OutboxWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: SendDirectInvitationInput,
  ): Promise<Result<{ id: string }, DomainError>> {
    if (!input.actorUserId) {
      return err(new UnauthorizedError("Not authenticated"));
    }
    const emailResult = Email.create(input.email);
    if (!emailResult.ok) {
      return emailResult;
    }

    const rawToken = generateSecureToken();
    const tokenHash = hashToken(rawToken);
    const now = this.clock.now();
    const id = this.ids.generate();
    const deliverySecretId = this.ids.generate();
    const role = input.role ?? "COMMUNITY_MEMBER";
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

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
          !capabilityPolicy.allows("organization:members:manage", {
            orgMembership: actor,
          })
        ) {
          return err(new ForbiddenError("Admin role required"));
        }
        const org = await this.orgs.findById(input.orgId, tx);
        if (!org?.isOperational) {
          return err(new PreconditionError("Organization is not operational"));
        }
        const invite = DirectInvitation.create({
          id,
          orgId: input.orgId,
          email: emailResult.value.value,
          role,
          tokenHash,
          expiresAt,
          acceptedAt: null,
          revokedAt: null,
          createdById: input.actorUserId!,
          createdAt: now,
        });
        await this.invitations.saveDirect(invite, tx);
        await this.deliverySecrets.create(
          {
            id: deliverySecretId,
            referenceId: id,
            purpose: "DIRECT_ORGANIZATION_INVITATION",
            payload: {
              template: "DIRECT_ORGANIZATION_INVITATION",
              to: emailResult.value.value,
              invitationId: id,
              organizationName: org.name,
              inviteToken: rawToken,
              appUrl: input.appUrl,
              expiresAt: expiresAt.toISOString(),
            },
            expiresAt,
            createdAt: now,
          },
          tx,
        );
        await this.outbox.append(
          {
            eventType: OutboxEventTypes.EMAIL_SEND,
            aggregateType: "DirectInvitation",
            aggregateId: id,
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            payload: {
              deliverySecretId,
              template: "DIRECT_ORGANIZATION_INVITATION",
              tags: [{ name: "type", value: "direct_invitation" }],
            },
            deduplicationKey: `direct-invitation-email:${id}`,
          },
          tx,
        );
        return ok({ id });
      },
    );
  }
}
