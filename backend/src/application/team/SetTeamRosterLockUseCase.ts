import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
import type { Team } from "../../domain/team/entities/Team";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
  ValidationError,
  type DomainError,
} from "../../domain/shared-kernel/errors/DomainError";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export class SetTeamRosterLockUseCase {
  constructor(
    private readonly teams: TeamRepository,
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly teamId: string;
    readonly locked: boolean;
    readonly expectedVersion: number;
    readonly reason: string;
  }): Promise<Result<Team, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const reason = input.reason.trim();
    if (!reason) return err(new ValidationError("Roster lock reason is required"));
    const now = this.clock.now();

    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const membership = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (!capabilityPolicy.allows("team:lock", { orgMembership: membership })) {
          return err(new ForbiddenError("Organization administrator required"));
        }

        const team = await this.teams.findById(input.orgId, input.teamId, tx);
        if (!team) return err(new NotFoundError("Team not found"));
        const desiredStatus = input.locked ? "LOCKED" : "ACTIVE";
        if (team.status === desiredStatus) {
          return ok(team);
        }
        if (team.status === "WITHDRAWN" || team.status === "DISQUALIFIED") {
          return err(
            new PreconditionError("Roster lock cannot change for this team", {
              code: "TEAM_ROSTER_LOCKED",
              status: team.status,
            }),
          );
        }
        if (team.version !== input.expectedVersion) {
          return err(versionConflict());
        }

        const updated = team.withRosterLocked(input.locked, now);
        if (!(await this.teams.updateIfVersion(updated, input.expectedVersion, tx))) {
          return err(versionConflict());
        }

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: input.locked ? "TEAM_ROSTER_LOCKED" : "TEAM_ROSTER_UNLOCKED",
            entityType: "Team",
            entityId: team.id,
            diff: {
              before: { status: team.status, version: team.version },
              after: { status: updated.status, version: updated.version },
              reason,
            },
            createdAt: now,
          }),
          tx,
        );
        await this.events.publish(
          {
            type: input.locked ? "team.roster.locked" : "team.roster.unlocked",
            occurredAt: now,
            orgId: input.orgId,
            actorId: input.actorUserId,
            aggregateType: "Team",
            aggregateId: team.id,
            payload: {
              challengeId: team.challengeId,
              teamId: team.id,
              status: updated.status,
              version: updated.version,
            },
          },
          tx,
        );
        return ok(updated);
      },
      { isolationLevel: "Serializable" },
    );
  }
}

function versionConflict(): ConflictError {
  return new ConflictError("Team version conflict", {
    code: "VERSION_CONFLICT",
  });
}
