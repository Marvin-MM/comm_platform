import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { OrgRepository } from "../../domain/organization/ports/OrgRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import { Org } from "../../domain/organization/entities/Org";
import { OrgMembership } from "../../domain/organization/entities/OrgMembership";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ConflictError,
  PreconditionError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { parseSlug } from "../../domain/shared-kernel/validation/slug";

export interface RegisterOrgInput {
  readonly actorUserId: string | null;
  readonly name: string;
  readonly slug: string;
  readonly description?: string | null;
}

export interface RegisterOrgOutput {
  readonly orgId: string;
  readonly status: string;
}

export class RegisterOrgUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly orgs: OrgRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: RegisterOrgInput): Promise<Result<RegisterOrgOutput, DomainError>> {
    if (!input.actorUserId) {
      return err(new UnauthorizedError("Not authenticated"));
    }
    const name = input.name.trim();
    if (name.length < 2 || name.length > 120) {
      return err(new ValidationError("Organization name must be 2–120 characters"));
    }
    // Reserved words and length are validated after normalisation, so `Admin` and ` admin `
    // are rejected just as `admin` is.
    const slugResult = parseSlug(input.slug || name, {
      subject: "organization slug",
    });
    if (!slugResult.ok) return slugResult;
    const slug = slugResult.value;

    const now = this.clock.now();
    const orgId = this.ids.generate();
    const membershipId = this.ids.generate();

    return this.uow.run(
      { userId: input.actorUserId, orgId: null, isSuperadmin: false },
      async (tx) => {
        const user = await this.users.findById(input.actorUserId!, tx);
        if (!user) {
          return err(new UnauthorizedError("Not authenticated"));
        }
        if (!user.isEmailVerified) {
          return err(
            new PreconditionError("Email verification required to create an organization"),
          );
        }

        const existing = await this.orgs.findBySlug(slug, tx);
        if (existing) {
          return err(new ConflictError("Organization slug already taken"));
        }

        const org = Org.create({
          id: orgId,
          name,
          slug,
          description: input.description ?? null,
          logoUrl: null,
          status: "PENDING_ACTIVATION",
          visibility: "PUBLIC",
          createdByUserId: user.id,
          activationReason: null,
          suspendedAt: null,
          suspensionReason: null,
          closedAt: null,
          createdAt: now,
          updatedAt: now,
        });
        await this.orgs.save(org, tx);

        const membership = OrgMembership.create({
          id: membershipId,
          orgId,
          userId: user.id,
          role: "OWNER",
          active: true,
          createdAt: now,
          updatedAt: now,
        });
        await this.memberships.save(membership, tx);

        return ok({ orgId, status: org.status });
      },
    );
  }
}
