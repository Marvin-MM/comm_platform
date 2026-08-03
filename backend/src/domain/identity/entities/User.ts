import type { Email } from "../value-objects/Email";
import type { PasswordHash } from "../value-objects/PasswordHash";

export interface UserProps {
  readonly id: string;
  readonly email: Email;
  /**
   * Unverified claim on a new address. Promoted to `email` only after code verification.
   * Optional so the many construction sites that never touch email change stay unchanged;
   * absent and null mean the same thing.
   */
  readonly pendingEmail?: Email | null;
  readonly pendingEmailRequestedAt?: Date | null;
  readonly passwordHash: PasswordHash | null;
  readonly displayName: string;
  readonly bio: string | null;
  readonly skills: ReadonlyArray<string>;
  readonly avatarUrl: string | null;
  readonly linkedInUrl: string | null;
  readonly githubUrl: string | null;
  readonly twitterUrl: string | null;
  readonly emailVerifiedAt: Date | null;
  readonly isSuperadmin: boolean;
  readonly platformRole?: "USER" | "SUPPORT" | "SUPERADMIN";
  /** Account-deletion lifecycle (§20.3). Optional so unrelated call sites stay unchanged. */
  readonly deletionRequestedAt?: Date | null;
  readonly deletionScheduledFor?: Date | null;
  readonly deletionReason?: string | null;
  readonly pseudonymizedAt?: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class User {
  private constructor(private props: UserProps) {}

  static create(props: UserProps): User {
    return new User(props);
  }

  get id(): string {
    return this.props.id;
  }
  get email(): Email {
    return this.props.email;
  }
  get pendingEmail(): Email | null {
    return this.props.pendingEmail ?? null;
  }
  get pendingEmailRequestedAt(): Date | null {
    return this.props.pendingEmailRequestedAt ?? null;
  }
  get passwordHash(): PasswordHash | null {
    return this.props.passwordHash;
  }
  get displayName(): string {
    return this.props.displayName;
  }
  get bio(): string | null {
    return this.props.bio;
  }
  get skills(): ReadonlyArray<string> {
    return this.props.skills;
  }
  get avatarUrl(): string | null {
    return this.props.avatarUrl;
  }
  get linkedInUrl(): string | null {
    return this.props.linkedInUrl;
  }
  get githubUrl(): string | null {
    return this.props.githubUrl;
  }
  get twitterUrl(): string | null {
    return this.props.twitterUrl;
  }
  get emailVerifiedAt(): Date | null {
    return this.props.emailVerifiedAt;
  }
  get isSuperadmin(): boolean {
    return this.props.isSuperadmin;
  }
  get platformRole(): "USER" | "SUPPORT" | "SUPERADMIN" {
    return (
      this.props.platformRole ??
      (this.props.isSuperadmin ? "SUPERADMIN" : "USER")
    );
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  get deletionRequestedAt(): Date | null {
    return this.props.deletionRequestedAt ?? null;
  }
  get deletionScheduledFor(): Date | null {
    return this.props.deletionScheduledFor ?? null;
  }
  get deletionReason(): string | null {
    return this.props.deletionReason ?? null;
  }
  get pseudonymizedAt(): Date | null {
    return this.props.pseudonymizedAt ?? null;
  }

  get isEmailVerified(): boolean {
    return this.props.emailVerifiedAt !== null;
  }

  /** True once the account has been scrubbed; such an account can no longer sign in. */
  get isPseudonymized(): boolean {
    return this.pseudonymizedAt !== null;
  }

  /** True while a cancellable deletion grace window is open. */
  get isDeletionPending(): boolean {
    return this.deletionScheduledFor !== null && !this.isPseudonymized;
  }

  withDeletionRequested(scheduledFor: Date, reason: string | null, at: Date): User {
    return new User({
      ...this.props,
      deletionRequestedAt: at,
      deletionScheduledFor: scheduledFor,
      deletionReason: reason,
      updatedAt: at,
    });
  }

  withDeletionCancelled(at: Date): User {
    return new User({
      ...this.props,
      deletionRequestedAt: null,
      deletionScheduledFor: null,
      deletionReason: null,
      updatedAt: at,
    });
  }

  withEmailVerified(at: Date): User {
    return new User({ ...this.props, emailVerifiedAt: at, updatedAt: at });
  }

  withPasswordHash(hash: PasswordHash, at: Date): User {
    return new User({ ...this.props, passwordHash: hash, updatedAt: at });
  }

  /** Records an unverified claim on a new address. `email` is untouched (§10.8). */
  withPendingEmail(email: Email, at: Date): User {
    return new User({
      ...this.props,
      pendingEmail: email,
      pendingEmailRequestedAt: at,
      updatedAt: at,
    });
  }

  withoutPendingEmail(at: Date): User {
    return new User({
      ...this.props,
      pendingEmail: null,
      pendingEmailRequestedAt: null,
      updatedAt: at,
    });
  }

  /**
   * Promotes the pending address to the verified primary email. Verification state moves
   * with it: the new address is verified by construction, the old one is discarded.
   */
  withPendingEmailPromoted(at: Date): User {
    const pending = this.props.pendingEmail;
    if (!pending) {
      return this;
    }
    return new User({
      ...this.props,
      email: pending,
      pendingEmail: null,
      pendingEmailRequestedAt: null,
      emailVerifiedAt: at,
      updatedAt: at,
    });
  }

  withProfile(
    patch: {
      displayName?: string;
      bio?: string | null;
      skills?: ReadonlyArray<string>;
      avatarUrl?: string | null;
      linkedInUrl?: string | null;
      githubUrl?: string | null;
      twitterUrl?: string | null;
    },
    at: Date,
  ): User {
    return new User({
      ...this.props,
      displayName: patch.displayName ?? this.props.displayName,
      bio: patch.bio !== undefined ? patch.bio : this.props.bio,
      skills: patch.skills ?? this.props.skills,
      avatarUrl: patch.avatarUrl !== undefined ? patch.avatarUrl : this.props.avatarUrl,
      linkedInUrl: patch.linkedInUrl !== undefined ? patch.linkedInUrl : this.props.linkedInUrl,
      githubUrl: patch.githubUrl !== undefined ? patch.githubUrl : this.props.githubUrl,
      twitterUrl: patch.twitterUrl !== undefined ? patch.twitterUrl : this.props.twitterUrl,
      updatedAt: at,
    });
  }

  withSuperadmin(isSuperadmin: boolean, at: Date): User {
    return new User({
      ...this.props,
      isSuperadmin,
      platformRole: isSuperadmin
        ? "SUPERADMIN"
        : this.platformRole === "SUPERADMIN"
          ? "USER"
          : this.platformRole,
      updatedAt: at,
    });
  }

  toProps(): UserProps {
    return this.props;
  }
}
