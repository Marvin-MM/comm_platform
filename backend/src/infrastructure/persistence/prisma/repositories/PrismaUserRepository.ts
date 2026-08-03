import type {
  LinkedOAuthAccount,
  UserRepository,
} from "../../../../domain/identity/ports/UserRepository";
import { User } from "../../../../domain/identity/entities/User";
import { Email } from "../../../../domain/identity/value-objects/Email";
import { PasswordHash } from "../../../../domain/identity/value-objects/PasswordHash";
import type { OAuthProvider } from "../../../../domain/identity/value-objects/OAuthIdentity";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { IdGenerator } from "../../../../domain/shared-kernel/ports/IdGenerator";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";
import { ConflictError } from "../../../../domain/shared-kernel/errors/DomainError";

/**
 * Detects a unique-constraint violation across the shapes it can arrive in: Prisma's P2002,
 * and the PostgreSQL 23505 raised by the pending-email conflict trigger, which surfaces
 * through the driver adapter rather than as a mapped Prisma error.
 */
function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = (error as { code?: unknown }).code;
  if (code === "P2002" || code === "23505") return true;
  const message = error instanceof Error ? error.message : "";
  return /UniqueConstraintViolation|unique constraint|already registered/i.test(message);
}

function mapUser(row: {
  id: string;
  email: string;
  pendingEmail: string | null;
  pendingEmailRequestedAt: Date | null;
  passwordHash: string | null;
  displayName: string;
  bio: string | null;
  skills: string[];
  avatarUrl: string | null;
  linkedInUrl: string | null;
  githubUrl: string | null;
  twitterUrl: string | null;
  emailVerifiedAt: Date | null;
  isSuperadmin: boolean;
  platformRole: string;
  deletionRequestedAt: Date | null;
  deletionScheduledFor: Date | null;
  deletionReason: string | null;
  pseudonymizedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): User {
  return User.create({
    id: row.id,
    email: Email.fromTrusted(row.email),
    pendingEmail: row.pendingEmail ? Email.fromTrusted(row.pendingEmail) : null,
    pendingEmailRequestedAt: row.pendingEmailRequestedAt,
    passwordHash: row.passwordHash
      ? PasswordHash.fromTrusted(row.passwordHash)
      : null,
    displayName: row.displayName,
    bio: row.bio,
    skills: row.skills,
    avatarUrl: row.avatarUrl,
    linkedInUrl: row.linkedInUrl,
    githubUrl: row.githubUrl,
    twitterUrl: row.twitterUrl,
    emailVerifiedAt: row.emailVerifiedAt,
    isSuperadmin: row.isSuperadmin,
    deletionRequestedAt: row.deletionRequestedAt,
    deletionScheduledFor: row.deletionScheduledFor,
    deletionReason: row.deletionReason,
    pseudonymizedAt: row.pseudonymizedAt,
    platformRole:
      row.platformRole === "SUPPORT" || row.platformRole === "SUPERADMIN"
        ? row.platformRole
        : "USER",
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export class PrismaUserRepository implements UserRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly idGenerator: IdGenerator,
  ) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async findById(id: string, tx?: Transaction): Promise<User | null> {
    const row = await this.db(tx).user.findUnique({ where: { id } });
    return row ? mapUser(row) : null;
  }

  async findByEmail(email: Email, tx?: Transaction): Promise<User | null> {
    const row = await this.db(tx).user.findUnique({ where: { email: email.value } });
    return row ? mapUser(row) : null;
  }

  async findByOAuth(
    provider: OAuthProvider,
    providerUserId: string,
    tx?: Transaction,
  ): Promise<User | null> {
    const account = await this.db(tx).oAuthAccount.findUnique({
      where: {
        provider_providerUserId: { provider, providerUserId },
      },
      include: { user: true },
    });
    return account ? mapUser(account.user) : null;
  }

  async save(user: User, tx?: Transaction): Promise<void> {
    try {
      await this.upsert(user, tx);
    } catch (error) {
      // Email uniqueness is enforced by `users_email_key`, `users_pending_email_key`, and
      // the pending-email conflict trigger. Callers pre-check availability, but a
      // concurrent claim can still land between the check and the write. Translate that
      // race into a domain conflict rather than letting a driver error reach GraphQL,
      // where it would be masked as INTERNAL_ERROR.
      if (isUniqueViolation(error)) {
        throw new ConflictError("That email address is already in use", {
          code: "EMAIL_ALREADY_REGISTERED",
        });
      }
      throw error;
    }
  }

  private async upsert(user: User, tx?: Transaction): Promise<void> {
    const p = user.toProps();
    await this.db(tx).user.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        email: p.email.value,
        pendingEmail: p.pendingEmail?.value ?? null,
        pendingEmailRequestedAt: p.pendingEmailRequestedAt,
        passwordHash: p.passwordHash?.value ?? null,
        displayName: p.displayName,
        bio: p.bio,
        skills: [...p.skills],
        avatarUrl: p.avatarUrl,
        linkedInUrl: p.linkedInUrl,
        githubUrl: p.githubUrl,
        twitterUrl: p.twitterUrl,
        emailVerifiedAt: p.emailVerifiedAt,
        isSuperadmin: p.isSuperadmin,
        platformRole:
          p.platformRole ?? (p.isSuperadmin ? "SUPERADMIN" : "USER"),
        deletionRequestedAt: p.deletionRequestedAt ?? null,
        deletionScheduledFor: p.deletionScheduledFor ?? null,
        deletionReason: p.deletionReason ?? null,
        pseudonymizedAt: p.pseudonymizedAt ?? null,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      },
      update: {
        email: p.email.value,
        pendingEmail: p.pendingEmail?.value ?? null,
        pendingEmailRequestedAt: p.pendingEmailRequestedAt,
        passwordHash: p.passwordHash?.value ?? null,
        displayName: p.displayName,
        bio: p.bio,
        skills: [...p.skills],
        avatarUrl: p.avatarUrl,
        linkedInUrl: p.linkedInUrl,
        githubUrl: p.githubUrl,
        twitterUrl: p.twitterUrl,
        emailVerifiedAt: p.emailVerifiedAt,
        isSuperadmin: p.isSuperadmin,
        platformRole:
          p.platformRole ?? (p.isSuperadmin ? "SUPERADMIN" : "USER"),
        deletionRequestedAt: p.deletionRequestedAt ?? null,
        deletionScheduledFor: p.deletionScheduledFor ?? null,
        deletionReason: p.deletionReason ?? null,
        pseudonymizedAt: p.pseudonymizedAt ?? null,
        updatedAt: p.updatedAt,
      },
    });
  }

  async linkOAuth(
    userId: string,
    provider: OAuthProvider,
    providerUserId: string,
    providerEmail: string | null,
    tx?: Transaction,
  ): Promise<void> {
    await this.db(tx).oAuthAccount.upsert({
      where: {
        provider_providerUserId: { provider, providerUserId },
      },
      create: {
        id: this.idGenerator.generate(),
        userId,
        provider,
        providerUserId,
        providerEmail,
      },
      update: {
        providerEmail,
        userId,
      },
    });
  }

  async isEmailAvailable(
    email: Email,
    forUserId: string,
    tx?: Transaction,
  ): Promise<boolean> {
    const rows = await this.db(tx).$queryRaw<Array<{ available: boolean }>>`
      SELECT app_security.email_available(${email.value}::citext, ${forUserId}::uuid)
        AS available
    `;
    return rows[0]?.available === true;
  }

  async listOAuthAccounts(
    userId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<LinkedOAuthAccount>> {
    const rows = await this.db(tx).oAuthAccount.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((row) => ({
      id: row.id,
      provider: row.provider as OAuthProvider,
      providerUserId: row.providerUserId,
      providerEmail: row.providerEmail,
      createdAt: row.createdAt,
    }));
  }

  async unlinkOAuth(
    userId: string,
    provider: OAuthProvider,
    tx?: Transaction,
  ): Promise<boolean> {
    // Scoped by userId as well as provider so a caller can never detach another
    // account's identity, independently of the RLS policy on oauth_accounts.
    const { count } = await this.db(tx).oAuthAccount.deleteMany({
      where: { userId, provider },
    });
    return count > 0;
  }
}
