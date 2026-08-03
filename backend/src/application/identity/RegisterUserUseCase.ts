import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { PasswordHasher } from "../../domain/identity/ports/PasswordHasher";
import { User } from "../../domain/identity/entities/User";
import { Email } from "../../domain/identity/value-objects/Email";
import type { PasswordPolicy } from "./PasswordPolicy";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import { ConflictError, ValidationError } from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export interface RegisterUserInput {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
  readonly appUrl: string;
  readonly superadminEmails: ReadonlyArray<string>;
}

export interface RegisterUserOutput {
  readonly userId: string;
  readonly email: string;
}

export class RegisterUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly passwordPolicy: PasswordPolicy,
  ) {}

  async execute(
    input: RegisterUserInput,
  ): Promise<Result<RegisterUserOutput, DomainError>> {
    const emailResult = Email.create(input.email);
    if (!emailResult.ok) {
      return emailResult;
    }
    const acceptable = await this.passwordPolicy.assertAcceptable(input.password);
    if (!acceptable.ok) {
      return acceptable;
    }
    const displayName = input.displayName.trim();
    if (displayName.length < 1 || displayName.length > 100) {
      return err(new ValidationError("displayName must be 1–100 characters"));
    }

    const now = this.clock.now();
    const passwordHash = await this.passwordHasher.hash(input.password);
    const userId = this.ids.generate();
    const isSuperadmin = input.superadminEmails.includes(emailResult.value.value);

    const result = await this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        const existing = await this.users.findByEmail(emailResult.value, tx);
        if (existing) {
          return err(new ConflictError("Email already registered"));
        }

        const user = User.create({
          id: userId,
          email: emailResult.value,
          passwordHash,
          displayName,
          bio: null,
          skills: [],
          avatarUrl: null,
          linkedInUrl: null,
          githubUrl: null,
          twitterUrl: null,
          emailVerifiedAt: null,
          isSuperadmin,
          createdAt: now,
          updatedAt: now,
        });
        await this.users.save(user, tx);
        return ok({ userId, email: emailResult.value.value });
      },
    );

    return result;
  }
}
