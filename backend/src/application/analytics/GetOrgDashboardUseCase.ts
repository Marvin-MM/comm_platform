import type { AnalyticsReadModel } from "../../domain/analytics/ports/AnalyticsReadModel";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export interface DashboardSnapshot {
  readonly memberCount: number;
  readonly challengeCount: number;
  readonly submissionCount: number;
  readonly teamCount: number;
  readonly engagementScore: number;
  readonly computedAt: string | null;
  readonly source: "rollup" | "empty";
}

/** Serves from rolled-up read model only — never live heavy aggregation. */
export class GetOrgDashboardUseCase {
  constructor(
    private readonly memberships: MembershipRepository,
    private readonly analytics: AnalyticsReadModel,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
  }): Promise<Result<DashboardSnapshot, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));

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
        if (!capabilityPolicy.allows("analytics:view", { orgMembership: actor })) {
          return err(new ForbiddenError("Admin role required"));
        }

        const rollup = await this.analytics.getOrgDashboard(input.orgId, tx);
        if (!rollup) {
          return ok({
            memberCount: 0,
            challengeCount: 0,
            submissionCount: 0,
            teamCount: 0,
            engagementScore: 0,
            computedAt: null,
            source: "empty" as const,
          });
        }

        return ok({
          memberCount: rollup.memberCount,
          challengeCount: rollup.challengeCount,
          submissionCount: rollup.submissionCount,
          teamCount: rollup.teamCount,
          engagementScore: rollup.engagementScore,
          computedAt: rollup.computedAt?.toISOString() ?? null,
          source: "rollup" as const,
        });
      },
    );
  }
}
