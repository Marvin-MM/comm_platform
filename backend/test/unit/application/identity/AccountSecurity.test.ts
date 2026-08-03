import { describe, expect, test } from "bun:test";
import { RecentAuthGuard } from "../../../../src/application/identity/RecentAuthGuard";
import { UnlinkOAuthProviderUseCase } from "../../../../src/application/identity/LinkOAuthProviderUseCase";
import { User } from "../../../../src/domain/identity/entities/User";
import { Email } from "../../../../src/domain/identity/value-objects/Email";
import { PasswordHash } from "../../../../src/domain/identity/value-objects/PasswordHash";
import type { PasswordHasher } from "../../../../src/domain/identity/ports/PasswordHasher";
import type {
  LinkedOAuthAccount,
  UserRepository,
} from "../../../../src/domain/identity/ports/UserRepository";
import type { OAuthProvider } from "../../../../src/domain/identity/value-objects/OAuthIdentity";
import type { SecurityEventInput } from "../../../../src/domain/audit/ports/SecurityEventWriter";
import type { UnitOfWork } from "../../../../src/domain/shared-kernel/ports/UnitOfWork";

const NOW = new Date("2026-07-30T12:00:00.000Z");

/** Accepts exactly the string "right-password" as matching any stored hash. */
const hasher: PasswordHasher = {
  async hash(plain: string) {
    return PasswordHash.fromTrusted(`hashed:${plain}:padding-to-min-length`);
  },
  async verify(plain: string) {
    return plain === "right-password";
  },
};

function makeUser(options: { withPassword: boolean }): User {
  return User.create({
    id: "11111111-1111-4111-8111-111111111111",
    email: Email.fromTrusted("owner@example.com"),
    passwordHash: options.withPassword
      ? PasswordHash.fromTrusted("hashed:right-password:padding-to-min-length")
      : null,
    displayName: "Owner",
    bio: null,
    skills: [],
    avatarUrl: null,
    linkedInUrl: null,
    githubUrl: null,
    twitterUrl: null,
    emailVerifiedAt: NOW,
    isSuperadmin: false,
    createdAt: NOW,
    updatedAt: NOW,
  });
}

const passthroughUow: UnitOfWork = {
  async run(_ctx, work) {
    return work({});
  },
  async execute(_ctx, operation) {
    return operation({});
  },
};

describe("RecentAuthGuard", () => {
  const guard = new RecentAuthGuard(hasher, 900);

  test("accepts the correct current password", async () => {
    const result = await guard.assertRecentAuth({
      user: makeUser({ withPassword: true }),
      currentPassword: "right-password",
      sessionCreatedAt: null,
      now: NOW,
    });
    expect(result.ok).toBe(true);
  });

  test("rejects a wrong current password", async () => {
    const result = await guard.assertRecentAuth({
      user: makeUser({ withPassword: true }),
      currentPassword: "wrong-password",
      sessionCreatedAt: NOW,
      now: NOW,
    });
    expect(result.ok).toBe(false);
  });

  test("a fresh session is not a substitute when a password exists", async () => {
    const result = await guard.assertRecentAuth({
      user: makeUser({ withPassword: true }),
      currentPassword: null,
      sessionCreatedAt: NOW,
      now: NOW,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.details?.code).toBe("RECENT_AUTH_REQUIRED");
    }
  });

  test("an OAuth-only account may re-prove with a recent session", async () => {
    const result = await guard.assertRecentAuth({
      user: makeUser({ withPassword: false }),
      currentPassword: null,
      sessionCreatedAt: new Date(NOW.getTime() - 60_000),
      now: NOW,
    });
    expect(result.ok).toBe(true);
  });

  test("an OAuth-only account is refused once the window has elapsed", async () => {
    const result = await guard.assertRecentAuth({
      user: makeUser({ withPassword: false }),
      currentPassword: null,
      sessionCreatedAt: new Date(NOW.getTime() - 901_000),
      now: NOW,
    });
    expect(result.ok).toBe(false);
  });

  test("boundary: exactly at the window edge is still accepted", async () => {
    const result = await guard.assertRecentAuth({
      user: makeUser({ withPassword: false }),
      currentPassword: null,
      sessionCreatedAt: new Date(NOW.getTime() - 900_000),
      now: NOW,
    });
    expect(result.ok).toBe(true);
  });
});

describe("UnlinkOAuthProviderUseCase last-login-method guard", () => {
  function build(options: {
    withPassword: boolean;
    linked: ReadonlyArray<OAuthProvider>;
  }) {
    const user = makeUser({ withPassword: options.withPassword });
    const accounts: LinkedOAuthAccount[] = options.linked.map((provider, index) => ({
      id: `account-${index}`,
      provider,
      providerUserId: `provider-user-${index}`,
      providerEmail: null,
      createdAt: NOW,
    }));
    const unlinked: OAuthProvider[] = [];
    const events: SecurityEventInput[] = [];

    const users: UserRepository = {
      async findById() {
        return user;
      },
      async findByEmail() {
        return null;
      },
      async findByOAuth() {
        return null;
      },
      async save() {},
      async isEmailAvailable() {
        return true;
      },
      async linkOAuth() {},
      async listOAuthAccounts() {
        return accounts;
      },
      async unlinkOAuth(_userId, provider) {
        const index = accounts.findIndex((a) => a.provider === provider);
        if (index === -1) return false;
        accounts.splice(index, 1);
        unlinked.push(provider);
        return true;
      },
    };

    const useCase = new UnlinkOAuthProviderUseCase(
      users,
      {
        async append(input) {
          events.push(input);
        },
      },
      new RecentAuthGuard(hasher, 900),
      passthroughUow,
      { now: () => NOW },
    );

    return { useCase, unlinked, events };
  }

  const baseInput = {
    userId: "11111111-1111-4111-8111-111111111111",
    currentPassword: "right-password",
    sessionCreatedAt: NOW,
    ipHash: null,
    userAgentHash: null,
  };

  test("refuses to remove the only sign-in method", async () => {
    const { useCase, unlinked } = build({
      withPassword: false,
      linked: ["GOOGLE"],
    });
    const result = await useCase.execute({
      ...baseInput,
      // No password exists, so the recent session is the accepted proof.
      currentPassword: null,
      provider: "GOOGLE",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.details?.code).toBe("LAST_LOGIN_METHOD");
    }
    expect(unlinked).toEqual([]);
  });

  test("allows unlinking when a password credential remains", async () => {
    const { useCase, unlinked, events } = build({
      withPassword: true,
      linked: ["GOOGLE"],
    });
    const result = await useCase.execute({ ...baseInput, provider: "GOOGLE" });
    expect(result.ok).toBe(true);
    expect(unlinked).toEqual(["GOOGLE"]);
    expect(events[0]?.eventType).toBe("auth.oauth.unlinked");
  });

  test("allows unlinking when another provider remains", async () => {
    const { useCase, unlinked } = build({
      withPassword: false,
      linked: ["GOOGLE", "GITHUB"],
    });
    const result = await useCase.execute({
      ...baseInput,
      currentPassword: null,
      provider: "GOOGLE",
    });
    expect(result.ok).toBe(true);
    expect(unlinked).toEqual(["GOOGLE"]);
  });

  test("unlinking a provider that is not linked reports NOT_FOUND", async () => {
    const { useCase } = build({ withPassword: true, linked: ["GOOGLE"] });
    const result = await useCase.execute({ ...baseInput, provider: "GITHUB" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("NOT_FOUND");
    }
  });

  test("recent-auth failure blocks the unlink before any state change", async () => {
    const { useCase, unlinked } = build({ withPassword: true, linked: ["GOOGLE"] });
    const result = await useCase.execute({
      ...baseInput,
      currentPassword: "wrong-password",
      provider: "GOOGLE",
    });
    expect(result.ok).toBe(false);
    expect(unlinked).toEqual([]);
  });

  test("security event metadata carries no provider identifiers", async () => {
    const { useCase, events } = build({ withPassword: true, linked: ["GOOGLE"] });
    await useCase.execute({ ...baseInput, provider: "GOOGLE" });
    const metadata = JSON.stringify(events[0]?.metadata ?? {});
    expect(metadata).toContain("GOOGLE");
    expect(metadata).not.toContain("provider-user-0");
    expect(metadata).not.toContain("right-password");
  });
});
