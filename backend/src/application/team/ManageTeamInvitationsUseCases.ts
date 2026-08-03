import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import { Email } from "../../domain/identity/value-objects/Email";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { ParticipationRepository } from "../../domain/participation/ports/ParticipationRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { EmailDeliverySecretStore } from "../../domain/shared-kernel/ports/EmailDeliverySecretStore";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
  ValidationError,
  type DomainError,
} from "../../domain/shared-kernel/errors/DomainError";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import {
  OutboxEventTypes,
  type OutboxWriter,
} from "../../domain/shared-kernel/ports/OutboxWriter";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { TeamInvitation } from "../../domain/team/entities/Team";
import type {
  TeamRepository,
  TeamWorkflowRepository,
} from "../../domain/team/ports/TeamRepository";
import { generateSecureToken, hashToken } from "../../shared/crypto/tokenHash";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

type Teams = TeamRepository & TeamWorkflowRepository;

export class CreateTeamInvitationUseCase {
  constructor(
    private readonly teams: Teams,
    private readonly memberships: MembershipRepository,
    private readonly deliverySecrets: EmailDeliverySecretStore,
    private readonly outbox: OutboxWriter,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly appUrl: string,
  ) {}

  async execute(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly teamId: string;
    readonly invitedUserId?: string | null;
    readonly invitedEmail?: string | null;
    readonly expiresInHours?: number;
  }): Promise<Result<{ invitationId: string; inviteToken: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    if (Boolean(input.invitedUserId) === Boolean(input.invitedEmail?.trim())) {
      return err(
        new ValidationError("Provide exactly one invited user or invited email"),
      );
    }
    const expiresInHours = input.expiresInHours ?? 168;
    if (!Number.isInteger(expiresInHours) || expiresInHours < 1 || expiresInHours > 720) {
      return err(new ValidationError("Invitation expiry must be 1 to 720 hours"));
    }
    const emailResult = input.invitedEmail
      ? Email.create(input.invitedEmail)
      : null;
    if (emailResult && !emailResult.ok) return emailResult;

    const now = this.clock.now();
    const invitationId = this.ids.generate();
    const deliverySecretId = this.ids.generate();
    const inviteToken = generateSecureToken(32);
    const expiresAt = new Date(now.getTime() + expiresInHours * 60 * 60 * 1000);

    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const team = await this.teams.findById(input.orgId, input.teamId, tx);
        if (!team) return err(new NotFoundError("Team not found"));
        if (team.rosterLocked) return err(rosterLocked());
        const [teamMembership, orgMembership] = await Promise.all([
          this.teams.findMembership(team.id, input.actorUserId!, tx),
          this.memberships.findByOrgAndUser(input.orgId, input.actorUserId!, tx),
        ]);
        if (
          !capabilityPolicy.allows("team:manage", {
            teamMembership,
            orgMembership,
          })
        ) {
          return err(new ForbiddenError("Team lead or organization admin required"));
        }

        const invitedUser = input.invitedUserId
          ? await this.teams.findInvitableUser(team.id, input.invitedUserId, tx)
          : null;
        if (input.invitedUserId && !invitedUser) {
          return err(
            new NotFoundError(
              "Invited user is not an active challenge participant",
            ),
          );
        }
        const invitedEmail = emailResult?.ok
          ? emailResult.value.value
          : invitedUser?.email ?? null;
        if (!invitedEmail) {
          return err(new ValidationError("Invitation target has no deliverable email"));
        }

        await this.teams.saveInvitation(
          TeamInvitation.create({
            id: invitationId,
            orgId: input.orgId,
            teamId: team.id,
            invitedUserId: invitedUser?.userId ?? null,
            invitedEmail,
            tokenHash: hashToken(inviteToken),
            status: "PENDING",
            expiresAt,
            acceptedAt: null,
            revokedAt: null,
            createdByUserId: input.actorUserId!,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        await this.deliverySecrets.create(
          {
            id: deliverySecretId,
            referenceId: invitationId,
            challengeId: null,
            purpose: "TEAM_INVITATION",
            payload: {
              template: "TEAM_INVITATION",
              to: invitedEmail,
              invitationId,
              teamName: team.name,
              inviteToken,
              appUrl: this.appUrl,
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
            aggregateType: "TeamInvitation",
            aggregateId: invitationId,
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            deduplicationKey: `team-invitation-email:${invitationId}`,
            payload: {
              deliverySecretId,
              template: "TEAM_INVITATION",
              tags: [{ name: "type", value: "team_invitation" }],
            },
          },
          tx,
        );
        // An in-product notification as well as the email (§19 "needs attention"). Only for a
        // known user: an email invitation has no account to notify yet, and inventing one
        // would leak that the address is unregistered.
        if (invitedUser?.userId) {
          await this.outbox.append(
            {
              eventType: OutboxEventTypes.DOMAIN_EVENT,
              aggregateType: "TeamInvitation",
              aggregateId: invitationId,
              orgId: input.orgId,
              actorUserId: input.actorUserId,
              deduplicationKey: `team-invitation-event:${invitationId}`,
              payload: {
                type: "team.invitation.created",
                invitationId,
                invitedUserId: invitedUser.userId,
                teamId: team.id,
                teamName: team.name,
                challengeId: team.challengeId,
              },
            },
            tx,
          );
        }
        await appendTeamInvitationAudit(
          this.audit,
          this.ids,
          {
            orgId: input.orgId,
            actorUserId: input.actorUserId!,
            action: "TEAM_INVITATION_CREATED",
            invitationId,
            diff: {
              teamId: team.id,
              invitedUserId: invitedUser?.userId ?? null,
              expiresAt: expiresAt.toISOString(),
            },
            at: now,
          },
          tx,
        );
        return ok({ invitationId, inviteToken });
      },
    );
  }
}

export class RespondToTeamInvitationUseCase {
  constructor(
    private readonly teams: Teams,
    private readonly participation: ParticipationRepository,
    private readonly outbox: OutboxWriter,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    readonly actorUserId: string | null;
    readonly orgId?: string | null;
    readonly invitationId: string;
    readonly inviteToken: string;
    readonly response: "ACCEPT" | "REJECT";
  }): Promise<
    Result<
      {
        teamId: string;
        orgId: string;
        status: "ACCEPTED" | "REJECTED";
      },
      DomainError
    >
  > {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    if (input.inviteToken.length < 32) {
      return err(new ForbiddenError("Invalid team invitation"));
    }
    const now = this.clock.now();
    const resolved = await this.uow.run(
      { userId: input.actorUserId, orgId: null, isSuperadmin: false },
      async (tx) =>
        this.teams.findInvitationByTokenHash(hashToken(input.inviteToken), tx),
    );
    if (
      !resolved ||
      resolved.id !== input.invitationId ||
      resolved.status !== "PENDING" ||
      resolved.expiresAt <= now ||
      (input.orgId && input.orgId !== resolved.orgId)
    ) {
      return err(new ForbiddenError("Invalid or expired team invitation"));
    }
    const verifiedOrgId = resolved.orgId;
    return this.uow.run(
      { userId: input.actorUserId, orgId: verifiedOrgId, isSuperadmin: false },
      async (tx) => {
        const invitation = await this.teams.findInvitationByTokenHash(
          hashToken(input.inviteToken),
          tx,
        );
        if (
          !invitation ||
          invitation.id !== input.invitationId ||
          invitation.orgId !== verifiedOrgId ||
          invitation.status !== "PENDING" ||
          invitation.expiresAt <= now
        ) {
          return err(new ForbiddenError("Invalid or expired team invitation"));
        }
        const team = await this.teams.findById(
          verifiedOrgId,
          invitation.teamId,
          tx,
        );
        if (!team) return err(new NotFoundError("Team not found"));
        if (input.response === "ACCEPT" && team.rosterLocked) {
          return err(rosterLocked());
        }

        const accepted =
          input.response === "ACCEPT"
            ? await this.accept(invitation.id, team, input.actorUserId!, now, tx)
            : await this.teams.consumeInvitation(
                invitation.id,
                "REJECTED",
                input.actorUserId!,
                now,
                tx,
              );
        if (!accepted) {
          return err(
            new ConflictError(
              input.response === "ACCEPT"
                ? "Invitation cannot be accepted or team is at capacity"
                : "Invitation was already handled",
              input.response === "ACCEPT"
                ? { code: "TEAM_CAPACITY_REACHED" }
                : undefined,
            ),
          );
        }

        const status = input.response === "ACCEPT" ? "ACCEPTED" : "REJECTED";
        await this.outbox.append(
          {
            eventType: OutboxEventTypes.DOMAIN_EVENT,
            aggregateType: "TeamInvitation",
            aggregateId: invitation.id,
            orgId: verifiedOrgId,
            actorUserId: input.actorUserId,
            deduplicationKey: `team-invitation:${invitation.id}:${status}`,
            payload: {
              eventType: `team.invitation.${status.toLowerCase()}`,
              schemaVersion: 1,
              teamId: team.id,
              invitationId: invitation.id,
            },
          },
          tx,
        );
        await appendTeamInvitationAudit(
          this.audit,
          this.ids,
          {
            orgId: verifiedOrgId,
            actorUserId: input.actorUserId!,
            action: `TEAM_INVITATION_${status}`,
            invitationId: invitation.id,
            diff: { teamId: team.id, status },
            at: now,
          },
          tx,
        );
        return ok({ teamId: team.id, orgId: verifiedOrgId, status });
      },
    );
  }

  private async accept(
    invitationId: string,
    team: { id: string; challengeId: string; maxMembers: number },
    actorUserId: string,
    at: Date,
    tx: Parameters<TeamWorkflowRepository["acceptInvitationAndJoin"]>[1],
  ): Promise<boolean> {
    const participant = await this.participation.findParticipant(
      team.challengeId,
      actorUserId,
      tx,
    );
    if (!participant?.isActive) return false;
    return this.teams.acceptInvitationAndJoin(
      {
        invitationId,
        actorUserId,
        membershipId: this.ids.generate(),
        maximumMembers: team.maxMembers,
        at,
      },
      tx,
    );
  }
}

function rosterLocked(): PreconditionError {
  return new PreconditionError("Team roster is locked", {
    code: "TEAM_ROSTER_LOCKED",
  });
}

export class RevokeTeamInvitationUseCase {
  constructor(
    private readonly teams: Teams,
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly invitationId: string;
  }): Promise<Result<{ revoked: true }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const invitation = await this.teams.findInvitationById(input.invitationId, tx);
        if (!invitation || invitation.orgId !== input.orgId) {
          return err(new NotFoundError("Team invitation not found"));
        }
        const [teamMember, orgMember] = await Promise.all([
          this.teams.findMembership(invitation.teamId, input.actorUserId!, tx),
          this.memberships.findByOrgAndUser(input.orgId, input.actorUserId!, tx),
        ]);
        if (
          !capabilityPolicy.allows("team:manage", {
            teamMembership: teamMember,
            orgMembership: orgMember,
          })
        ) {
          return err(new ForbiddenError("Team lead or organization admin required"));
        }
        if (invitation.status === "REVOKED") return ok({ revoked: true });
        if (invitation.status !== "PENDING") {
          return err(new ConflictError("Invitation was already handled"));
        }
        const revoked = await this.teams.consumeInvitation(
          invitation.id,
          "REVOKED",
          input.actorUserId!,
          now,
          tx,
        );
        if (!revoked) return err(new ConflictError("Invitation was already handled"));
        await appendTeamInvitationAudit(
          this.audit,
          this.ids,
          {
            orgId: input.orgId,
            actorUserId: input.actorUserId!,
            action: "TEAM_INVITATION_REVOKED",
            invitationId: invitation.id,
            diff: { teamId: invitation.teamId, status: "REVOKED" },
            at: now,
          },
          tx,
        );
        return ok({ revoked: true });
      },
    );
  }
}

async function appendTeamInvitationAudit(
  audit: AuditLogWriter,
  ids: IdGenerator,
  input: {
    readonly orgId: string;
    readonly actorUserId: string;
    readonly action: string;
    readonly invitationId: string;
    readonly diff: Readonly<Record<string, unknown>>;
    readonly at: Date;
  },
  tx: Parameters<AuditLogWriter["append"]>[1],
): Promise<void> {
  await audit.append(
    AuditLogEntry.create({
      id: ids.generate(),
      orgId: input.orgId,
      actorUserId: input.actorUserId,
      action: input.action,
      entityType: "TeamInvitation",
      entityId: input.invitationId,
      diff: input.diff,
      createdAt: input.at,
    }),
    tx,
  );
}
