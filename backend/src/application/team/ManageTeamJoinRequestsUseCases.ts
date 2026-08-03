import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { ParticipationRepository } from "../../domain/participation/ports/ParticipationRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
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
import type { Transaction, UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { TeamJoinRequest } from "../../domain/team/entities/Team";
import type {
  TeamRepository,
  TeamWorkflowRepository,
} from "../../domain/team/ports/TeamRepository";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

type Teams = TeamRepository & TeamWorkflowRepository;

export class RequestToJoinTeamUseCase {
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
    readonly orgId: string;
    readonly teamId: string;
    readonly message?: string | null;
  }): Promise<Result<{ requestId: string; alreadyPending: boolean }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const message = input.message?.trim() || null;
    if (message && message.length > 1000) {
      return err(new ValidationError("Join request message is too long"));
    }
    const now = this.clock.now();
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const team = await this.teams.findById(input.orgId, input.teamId, tx);
        if (!team) return err(new NotFoundError("Team not found"));
        if (team.rosterLocked) return err(rosterLocked());
        const participant = await this.participation.findParticipant(
          team.challengeId,
          input.actorUserId!,
          tx,
        );
        if (
          !capabilityPolicy.allows("team:join", {
            authenticated: true,
            participant,
          })
        ) {
          return err(
            new ForbiddenError("Approved challenge participation required", {
              code: "PARTICIPANT_NOT_APPROVED",
            }),
          );
        }
        if (await this.teams.findMembership(team.id, input.actorUserId!, tx)) {
          return err(new ConflictError("Already a member of this team"));
        }
        const existing = await this.teams.findPendingJoinRequest(
          team.id,
          participant!.id,
          tx,
        );
        if (existing) return ok({ requestId: existing.id, alreadyPending: true });

        const requestId = this.ids.generate();
        await this.teams.saveJoinRequest(
          TeamJoinRequest.create({
            id: requestId,
            orgId: input.orgId,
            teamId: team.id,
            participantId: participant!.id,
            status: "PENDING",
            message,
            decidedAt: null,
            decidedByUserId: null,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        await appendJoinRequestEffects(
          this.outbox,
          this.audit,
          this.ids,
          {
            orgId: input.orgId,
            actorUserId: input.actorUserId!,
            requestId,
            teamId: team.id,
            status: "PENDING",
            at: now,
          },
          tx,
        );
        return ok({ requestId, alreadyPending: false });
      },
    );
  }
}

export class DecideTeamJoinRequestUseCase {
  constructor(
    private readonly teams: Teams,
    private readonly memberships: MembershipRepository,
    private readonly outbox: OutboxWriter,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly requestId: string;
    readonly decision: "APPROVE" | "REJECT";
  }): Promise<Result<{ status: "APPROVED" | "REJECTED" }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const request = await this.teams.findJoinRequestById(input.requestId, tx);
        if (!request || request.orgId !== input.orgId) {
          return err(new NotFoundError("Team join request not found"));
        }
        const team = await this.teams.findById(input.orgId, request.teamId, tx);
        if (!team) return err(new NotFoundError("Team not found"));
        if (input.decision === "APPROVE" && team.rosterLocked) {
          return err(rosterLocked());
        }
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
        if (request.status !== "PENDING") {
          const desired = input.decision === "APPROVE" ? "APPROVED" : "REJECTED";
          if (request.status === desired) return ok({ status: desired });
          return err(new ConflictError("Join request was already handled"));
        }

        const status = input.decision === "APPROVE" ? "APPROVED" : "REJECTED";
        const changed =
          input.decision === "APPROVE"
            ? await this.teams.approveJoinRequestAndJoin(
                {
                  requestId: request.id,
                  actorUserId: input.actorUserId!,
                  membershipId: this.ids.generate(),
                  maximumMembers: team.maxMembers,
                  at: now,
                },
                tx,
              )
            : await this.teams.decideJoinRequest(
                request.id,
                "REJECTED",
                input.actorUserId!,
                now,
                tx,
              );
        if (!changed) {
          return err(
            new ConflictError(
              input.decision === "APPROVE"
                ? "Join request cannot be approved or team is at capacity"
                : "Join request was already handled",
              input.decision === "APPROVE"
                ? { code: "TEAM_CAPACITY_REACHED" }
                : undefined,
            ),
          );
        }
        await appendJoinRequestEffects(
          this.outbox,
          this.audit,
          this.ids,
          {
            orgId: input.orgId,
            actorUserId: input.actorUserId!,
            requestId: request.id,
            teamId: team.id,
            status,
            at: now,
          },
          tx,
        );
        return ok({ status });
      },
    );
  }
}

function rosterLocked(): PreconditionError {
  return new PreconditionError("Team roster is locked", {
    code: "TEAM_ROSTER_LOCKED",
  });
}

export class WithdrawTeamJoinRequestUseCase {
  constructor(
    private readonly teams: Teams,
    private readonly outbox: OutboxWriter,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly requestId: string;
  }): Promise<Result<{ withdrawn: true }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const request = await this.teams.findJoinRequestById(input.requestId, tx);
        if (!request || request.orgId !== input.orgId) {
          return err(new NotFoundError("Team join request not found"));
        }
        if (request.status === "WITHDRAWN") return ok({ withdrawn: true });
        if (request.status !== "PENDING") {
          return err(new ConflictError("Join request was already handled"));
        }
        const changed = await this.teams.decideJoinRequest(
          request.id,
          "WITHDRAWN",
          input.actorUserId!,
          now,
          tx,
        );
        if (!changed) return err(new ConflictError("Join request was already handled"));
        await appendJoinRequestEffects(
          this.outbox,
          this.audit,
          this.ids,
          {
            orgId: input.orgId,
            actorUserId: input.actorUserId!,
            requestId: request.id,
            teamId: request.teamId,
            status: "WITHDRAWN",
            at: now,
          },
          tx,
        );
        return ok({ withdrawn: true });
      },
    );
  }
}

async function appendJoinRequestEffects(
  outbox: OutboxWriter,
  audit: AuditLogWriter,
  ids: IdGenerator,
  input: {
    readonly orgId: string;
    readonly actorUserId: string;
    readonly requestId: string;
    readonly teamId: string;
    readonly status: string;
    readonly at: Date;
  },
  tx: Transaction,
): Promise<void> {
  await audit.append(
    AuditLogEntry.create({
      id: ids.generate(),
      orgId: input.orgId,
      actorUserId: input.actorUserId,
      action: `TEAM_JOIN_REQUEST_${input.status}`,
      entityType: "TeamJoinRequest",
      entityId: input.requestId,
      diff: { teamId: input.teamId, status: input.status },
      createdAt: input.at,
    }),
    tx,
  );
  await outbox.append(
    {
      eventType: OutboxEventTypes.DOMAIN_EVENT,
      aggregateType: "TeamJoinRequest",
      aggregateId: input.requestId,
      orgId: input.orgId,
      actorUserId: input.actorUserId,
      deduplicationKey: `team-join-request:${input.requestId}:${input.status}`,
      payload: {
        eventType: `team.join_request.${input.status.toLowerCase()}`,
        schemaVersion: 1,
        requestId: input.requestId,
        teamId: input.teamId,
      },
    },
    tx,
  );
}
