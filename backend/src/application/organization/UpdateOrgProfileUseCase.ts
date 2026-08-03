import type { OrgRepository } from "../../domain/organization/ports/OrgRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { Org, OrgVisibility } from "../../domain/organization/entities/Org";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export interface UpdateOrgProfileInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly name?: string;
  readonly description?: string | null;
  readonly logoUrl?: string | null;
  readonly visibility?: OrgVisibility;
}

export class UpdateOrgProfileUseCase {
  constructor(
    private readonly orgs: OrgRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: UpdateOrgProfileInput): Promise<Result<Org, DomainError>> {
    if (!input.actorUserId) {
      return err(new UnauthorizedError("Not authenticated"));
    }
    if (input.name !== undefined) {
      const name = input.name.trim();
      if (name.length < 2 || name.length > 120) {
        return err(new ValidationError("Organization name must be 2–120 characters"));
      }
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
          !capabilityPolicy.allows("organization:profile:manage", {
            orgMembership: actor,
          })
        ) {
          return err(new ForbiddenError("Admin role required"));
        }

        const org = await this.orgs.findById(input.orgId, tx);
        if (!org) {
          return err(new NotFoundError("Organization not found"));
        }
        if (!org.isOperational) {
          return err(
            new PreconditionError("Organization is not operational"),
          );
        }

        const updated = org.withProfile(
          {
            name: input.name?.trim(),
            description: input.description,
            logoUrl: input.logoUrl,
            visibility: input.visibility,
          },
          now,
        );
        await this.orgs.save(updated, tx);
        return ok(updated);
      },
    );
  }
}
