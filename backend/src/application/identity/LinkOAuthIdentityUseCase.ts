import type { UserRepository } from "../../domain/identity/ports/UserRepository";
import type { SessionStore } from "../../domain/identity/ports/SessionStore";
import type { OAuthUserProfile } from "../../domain/identity/ports/OAuthProvider";
import { User } from "../../domain/identity/entities/User";
import type { Session } from "../../domain/identity/entities/Session";
import { Email } from "../../domain/identity/value-objects/Email";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  PreconditionError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export interface CompleteOAuthLoginInput {
  readonly profile: OAuthUserProfile;
  readonly userAgent: string | null;
  readonly ipAddress: string | null;
  readonly slidingTtlSeconds: number;
  readonly absoluteTtlSeconds: number;
  readonly superadminEmails: ReadonlyArray<string>;
}

export interface CompleteOAuthLoginOutput {
  readonly session: Session;
  readonly user: User;
  readonly created: boolean;
}

/**
 * Completes OAuth login: finds or creates user, links identity, creates session.
 */
export class CompleteOAuthLoginUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionStore,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: CompleteOAuthLoginInput,
  ): Promise<Result<CompleteOAuthLoginOutput, DomainError>> {
    const { profile } = input;
    if (!profile.providerUserId) {
      return err(new ValidationError("Invalid OAuth profile"));
    }

    const now = this.clock.now();

    const userResult = await this.uow.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        let user = await this.users.findByOAuth(
          profile.provider,
          profile.providerUserId,
          tx,
        );
        let created = false;

        if (!user && profile.email) {
          const emailResult = Email.create(profile.email);
          if (emailResult.ok) {
            const existingEmailUser = await this.users.findByEmail(emailResult.value, tx);
            if (existingEmailUser) {
              return err(
                new PreconditionError("Explicit OAuth account linking is required", {
                  code: "OAUTH_LINK_REQUIRED",
                }),
              );
            }
          }
        }

        if (!user) {
          if (!profile.email) {
            return err(
              new PreconditionError(
                "OAuth provider did not supply an email; cannot create account",
              ),
            );
          }
          const emailResult = Email.create(profile.email);
          if (!emailResult.ok) {
            return emailResult;
          }
          created = true;
          const isSuperadmin = input.superadminEmails.includes(emailResult.value.value);
          user = User.create({
            id: this.ids.generate(),
            email: emailResult.value,
            passwordHash: null,
            displayName: profile.displayName,
            bio: null,
            skills: [],
            avatarUrl: profile.avatarUrl,
            linkedInUrl: null,
            githubUrl: null,
            twitterUrl: null,
            emailVerifiedAt: profile.emailVerified ? now : null,
            isSuperadmin,
            createdAt: now,
            updatedAt: now,
          });
          await this.users.save(user, tx);
        } else if (profile.emailVerified && !user.isEmailVerified) {
          user = user.withEmailVerified(now);
          await this.users.save(user, tx);
        }

        await this.users.linkOAuth(
          user.id,
          profile.provider,
          profile.providerUserId,
          profile.email,
          tx,
        );

        return ok({ user, created });
      },
    );

    if (!userResult.ok) {
      return userResult;
    }

    const session = await this.sessions.create(
      {
        userId: userResult.value.user.id,
        lastUsedOrgId: null,
        userAgent: input.userAgent,
        ipAddress: input.ipAddress,
        slidingTtlSeconds: input.slidingTtlSeconds,
        absoluteTtlSeconds: input.absoluteTtlSeconds,
      },
      now,
    );

    return ok({
      session,
      user: userResult.value.user,
      created: userResult.value.created,
    });
  }
}
