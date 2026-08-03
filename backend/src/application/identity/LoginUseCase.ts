import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { PasswordHasher } from "../../domain/identity/ports/PasswordHasher";
import type { SessionStore } from "../../domain/identity/ports/SessionStore";
import type { Session } from "../../domain/identity/entities/Session";
import type { User } from "../../domain/identity/entities/User";
import { Email } from "../../domain/identity/value-objects/Email";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import { UnauthorizedError } from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export interface LoginInput {
  readonly email: string;
  readonly password: string;
  readonly userAgent: string | null;
  readonly ipAddress: string | null;
  readonly slidingTtlSeconds: number;
  readonly absoluteTtlSeconds: number;
}

export interface LoginOutput {
  readonly session: Session;
  readonly user: User;
}

export class LoginUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly sessions: SessionStore,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: LoginInput): Promise<Result<LoginOutput, DomainError>> {
    const emailResult = Email.create(input.email);
    if (!emailResult.ok) {
      return err(new UnauthorizedError("Invalid credentials"));
    }

    const user = await this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => this.users.findByEmail(emailResult.value, tx),
    );
    if (!user || !user.passwordHash) {
      return err(new UnauthorizedError("Invalid credentials"));
    }

    const valid = await this.passwordHasher.verify(input.password, user.passwordHash);
    if (!valid) {
      return err(new UnauthorizedError("Invalid credentials"));
    }

    const now = this.clock.now();
    const session = await this.sessions.create(
      {
        userId: user.id,
        lastUsedOrgId: null,
        userAgent: input.userAgent,
        ipAddress: input.ipAddress,
        slidingTtlSeconds: input.slidingTtlSeconds,
        absoluteTtlSeconds: input.absoluteTtlSeconds,
      },
      now,
    );

    return ok({ session, user });
  }
}
