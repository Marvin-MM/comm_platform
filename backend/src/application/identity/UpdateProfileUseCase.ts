import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { User } from "../../domain/identity/entities/User";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export interface UpdateProfileInput {
  readonly userId: string | null;
  readonly displayName?: string;
  readonly bio?: string | null;
  readonly skills?: ReadonlyArray<string>;
  readonly linkedInUrl?: string | null;
  readonly githubUrl?: string | null;
  readonly twitterUrl?: string | null;
}

export class UpdateProfileUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: UpdateProfileInput): Promise<Result<User, DomainError>> {
    if (!input.userId) {
      return err(new UnauthorizedError("Not authenticated"));
    }
    if (input.displayName !== undefined) {
      const name = input.displayName.trim();
      if (name.length < 1 || name.length > 100) {
        return err(new ValidationError("displayName must be 1–100 characters"));
      }
    }

    const now = this.clock.now();
    return this.uow.run(
      { userId: input.userId, orgId: null, isSuperadmin: false },
      async (tx) => {
        const user = await this.users.findById(input.userId!, tx);
        if (!user) {
          return err(new NotFoundError("User not found"));
        }
        const updated = user.withProfile(
          {
            displayName: input.displayName?.trim(),
            bio: input.bio,
            skills: input.skills,
            linkedInUrl: input.linkedInUrl,
            githubUrl: input.githubUrl,
            twitterUrl: input.twitterUrl,
          },
          now,
        );
        await this.users.save(updated, tx);
        return ok(updated);
      },
    );
  }
}
