import { z } from "zod";
import type { GraphQLContext } from "../context/GraphQLContext";
import { assertOk, mapDomainError } from "../errors/mapDomainError";
import { GraphQLError } from "graphql";
import type { DomainError } from "../../../domain/shared-kernel/errors/DomainError";
import { generateSecureToken } from "../../../shared/crypto/tokenHash";
import { privacyHash } from "../../../shared/crypto/privacyHash";
import type { User } from "../../../domain/identity/entities/User";
import type { SecurityEventInput } from "../../../domain/audit/ports/SecurityEventWriter";
import { withRls } from "../context/withRls";

async function assertCaptcha(
  ctx: GraphQLContext,
  captchaToken: string | null | undefined,
): Promise<void> {
  const captcha = ctx.container.captchaVerifier;
  if (!captcha.required && !ctx.container.config.CAPTCHA_REQUIRED) return;
  const ok = await captcha.verify(captchaToken, ctx.ipAddress);
  if (!ok) {
    ctx.container.metrics.inc("captcha_failures_total");
    throw new GraphQLError("Captcha verification failed", {
      extensions: { code: "CAPTCHA_FAILED" },
    });
  }
}

function securityHashes(ctx: GraphQLContext) {
  const pepper = ctx.container.config.CODE_DIGEST_SECRET;
  return {
    ipHash: privacyHash(ctx.ipAddress, pepper),
    userAgentHash: privacyHash(ctx.userAgent, pepper),
  };
}

function mapDomainErrorForLogin(error: DomainError): GraphQLError {
  return mapDomainError(error);
}

function mapUser(user: User, includePrivate: boolean) {
  return {
    id: user.id,
    email: includePrivate ? user.email.value : null,
    displayName: user.displayName,
    bio: user.bio,
    skills: user.skills,
    avatarUrl: user.avatarUrl,
    linkedInUrl: includePrivate ? user.linkedInUrl : null,
    githubUrl: user.githubUrl,
    twitterUrl: includePrivate ? user.twitterUrl : null,
    emailVerified: user.isEmailVerified,
    isSuperadmin: includePrivate ? user.isSuperadmin : false,
    pendingEmailHint:
      includePrivate && user.pendingEmail ? maskEmail(user.pendingEmail.value) : null,
    accountDeletion: includePrivate
      ? {
          pending: user.isDeletionPending,
          requestedAt: user.deletionRequestedAt?.toISOString() ?? null,
          scheduledFor: user.deletionScheduledFor?.toISOString() ?? null,
        }
      : null,
    createdAt: user.createdAt.toISOString(),
  };
}

/** `alice@example.com` → `a***e@example.com`. Recognisable without being harvestable. */
function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at <= 0) return "***";
  const local = email.slice(0, at);
  const domain = email.slice(at);
  if (local.length <= 2) return `${local[0]}***${domain}`;
  return `${local[0]}***${local[local.length - 1]}${domain}`;
}

/**
 * Coarse, bounded client label. Deliberately not the raw user-agent: this value is rendered
 * in a device list and a full UA string is a fingerprinting surface with no extra value.
 */
function clientLabel(userAgent: string | null): string {
  if (!userAgent) return "Unknown client";
  const ua = userAgent.toLowerCase();
  const platform = ua.includes("android")
    ? "Android"
    : ua.includes("iphone") || ua.includes("ipad") || ua.includes("ios")
      ? "iOS"
      : ua.includes("mac os") || ua.includes("macintosh")
        ? "macOS"
        : ua.includes("windows")
          ? "Windows"
          : ua.includes("linux")
            ? "Linux"
            : "Unknown platform";
  const browser = ua.includes("edg/")
    ? "Edge"
    : ua.includes("chrome/") && !ua.includes("chromium")
      ? "Chrome"
      : ua.includes("firefox/")
        ? "Firefox"
        : ua.includes("safari/") && !ua.includes("chrome/")
          ? "Safari"
          : /curl|wget|bun|node|python|go-http/.test(ua)
            ? "API client"
            : "Unknown browser";
  return `${browser} on ${platform}`;
}

/**
 * Stable pseudonym for a source network. Peppered so it cannot be reversed to an address
 * or correlated across accounts, but consistent enough to spot an unfamiliar sign-in.
 */
function networkLabel(ctx: GraphQLContext, ipAddress: string | null): string {
  const hashed = privacyHash(ipAddress, ctx.container.config.CODE_DIGEST_SECRET);
  return hashed ? hashed.slice(0, 12) : "unknown";
}

function requireUserId(ctx: GraphQLContext): string {
  const userId = ctx.user?.id;
  if (!userId) {
    throw new GraphQLError("Authentication required", {
      extensions: { code: "UNAUTHORIZED" },
    });
  }
  return userId;
}

function setSessionCookie(ctx: GraphQLContext, sessionId: string): void {
  // Cookie is set via Yoga plugins / Elysia response headers in server.ts using a side-channel
  (ctx.request as Request & { __setSessionId?: string }).__setSessionId = sessionId;
}

function clearSessionCookie(ctx: GraphQLContext): void {
  (ctx.request as Request & { __clearSession?: boolean }).__clearSession = true;
}

async function appendSecurityEvent(
  ctx: GraphQLContext,
  input: SecurityEventInput,
): Promise<void> {
  await ctx.container.unitOfWork.run(
    {
      userId: input.userId ?? null,
      orgId: input.orgId ?? null,
      isSuperadmin: false,
      systemActor: input.userId == null,
    },
    (tx) => ctx.container.securityEventWriter.append(input, tx),
  );
}

export const identityResolvers = {
  Query: {
    me: (_: unknown, __: unknown, ctx: GraphQLContext) => {
      if (!ctx.user) return null;
      return mapUser(ctx.user, true);
    },
    /**
     * Session-scoped list: anonymous callers get [] (same soft-auth pattern as `me` → null).
     * App shells load this on every page; throwing UNAUTHORIZED spams logs and breaks FE hydration.
     */
    myMemberships: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      if (!ctx.user) return [];
      const { memberships, organizations } = await withRls(ctx, null, async (tx) => {
        const rows = await ctx.container.membershipRepository.findActiveByUser(
          ctx.user!.id,
          tx,
        );
        // One batched read rather than one query per membership. The app shell renders an
        // organization switcher on every authenticated page, so an N+1 here was paid on the
        // hottest path in the product and grew with how many organizations someone joined.
        return {
          memberships: rows,
          organizations: await ctx.container.orgRepository.findManyByIds(
            rows.map((row) => row.orgId),
            tx,
          ),
        };
      });
      const byId = new Map(organizations.map((org) => [org.id, org]));

      return memberships.map((m) => ({
        id: m.id,
        orgId: m.orgId,
        userId: m.userId,
        role: m.role,
        status: m.status,
        version: m.version,
        joinedAt: m.joinedAt?.toISOString() ?? null,
        leftAt: m.leftAt?.toISOString() ?? null,
        active: m.active,
        // A membership whose organization is not readable should not exist, but a fallback
        // keeps a non-null field non-null rather than failing the whole query.
        organizationName: byId.get(m.orgId)?.name ?? "Unavailable",
        organizationSlug: byId.get(m.orgId)?.slug ?? "",
        createdAt: m.createdAt.toISOString(),
      }));
    },
    /**
     * Soft-auth like `me`/`myMemberships`: anonymous clients get an empty list rather than
     * an error, so an app shell can load this unconditionally.
     */
    mySessions: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      if (!ctx.user) return [];
      const result = await ctx.container.listMySessions.execute({
        userId: ctx.user.id,
        currentSessionId: ctx.sessionId,
      });
      return assertOk(result).map((session) => ({
        reference: session.reference,
        current: session.current,
        createdAt: session.createdAt.toISOString(),
        lastSeenAt: session.lastSeenAt.toISOString(),
        // The effective end of life is whichever expiry lands first.
        expiresAt: (session.slidingExpiresAt < session.absoluteExpiresAt
          ? session.slidingExpiresAt
          : session.absoluteExpiresAt
        ).toISOString(),
        clientLabel: clientLabel(session.userAgent),
        networkLabel: networkLabel(ctx, session.ipAddress),
      }));
    },

    myLoginMethods: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      if (!ctx.user) return null;
      const providers = await withRls(ctx, null, (tx) =>
        ctx.container.userRepository.listOAuthAccounts(ctx.user!.id, tx),
      );
      const hasPassword = ctx.user.passwordHash !== null;
      return {
        hasPassword,
        providers: providers.map((account) => ({
          provider: account.provider,
          linkedAt: account.createdAt.toISOString(),
        })),
        // Mirrors the LAST_LOGIN_METHOD guard in UnlinkOAuthProviderUseCase so the UI can
        // disable the control instead of surfacing a rejection.
        canUnlinkProvider: hasPassword || providers.length > 1,
      };
    },

    publicUser: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const user = await withRls(ctx, null, (tx) =>
        ctx.container.userRepository.findById(args.id, tx),
      );
      if (!user) return null;
      return {
        id: user.id,
        displayName: user.displayName,
        bio: user.bio,
        skills: user.skills,
        avatarUrl: user.avatarUrl,
        githubUrl: user.githubUrl,
      };
    },
  },
  Mutation: {
    register: async (
      _: unknown,
      args: {
        email: string;
        password: string;
        displayName: string;
        captchaToken?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const schema = z.object({
        email: z.string().email(),
        password: z.string().min(10).max(1024),
        displayName: z.string().min(1).max(100),
        captchaToken: z.string().max(4000).nullable().optional(),
      });
      const input = schema.parse(args);

      const ip = ctx.ipAddress ?? "unknown";
      const rl = await ctx.container.rateLimiter.check(
        `register:ip:${ip}`,
        ctx.container.config.RATE_LIMIT_REGISTER_PER_MINUTE,
        60,
      );
      if (!rl.allowed) {
        ctx.container.metrics.inc("rate_limit_hits_total", { op: "register" });
        throw new GraphQLError("Rate limit exceeded", { extensions: { code: "RATE_LIMITED" } });
      }
      await assertCaptcha(ctx, input.captchaToken);

      const result = await ctx.container.registerUser.execute({
        email: input.email,
        password: input.password,
        displayName: input.displayName,
        appUrl: ctx.container.config.APP_URL,
        superadminEmails: ctx.container.config.SUPERADMIN_EMAILS,
      });
      assertOk(result);
      assertOk(
        await ctx.container.requestEmailVerificationCode.execute({
          email: input.email,
          ipAddress: ctx.ipAddress,
          userAgent: ctx.userAgent,
          sessionId: ctx.sessionId,
        }),
      );

      // Auto-login after register is optional; we require verification first for org actions.
      // Still create session for browsing.
      const login = await ctx.container.login.execute({
        email: input.email,
        password: input.password,
        userAgent: ctx.userAgent,
        ipAddress: ctx.ipAddress,
        slidingTtlSeconds: ctx.container.config.SESSION_SLIDING_TTL_SECONDS,
        absoluteTtlSeconds: ctx.container.config.SESSION_ABSOLUTE_TTL_SECONDS,
      });
      const sessionResult = assertOk(login);
      setSessionCookie(ctx, sessionResult.session.id);
      const hashes = securityHashes(ctx);
      await appendSecurityEvent(ctx, {
        userId: sessionResult.user.id,
        eventType: "auth.register.success",
        ipHash: hashes.ipHash,
        userAgentHash: hashes.userAgentHash,
      });
      ctx.container.metrics.inc("auth_register_total", { status: "success" });
      return { user: mapUser(sessionResult.user, true) };
    },

    login: async (
      _: unknown,
      args: { email: string; password: string; captchaToken?: string | null },
      ctx: GraphQLContext,
    ) => {
      const schema = z.object({
        email: z.string().email(),
        password: z.string().min(1),
        captchaToken: z.string().max(4000).nullable().optional(),
      });
      const input = schema.parse(args);

      const ip = ctx.ipAddress ?? "unknown";
      const rlIp = await ctx.container.rateLimiter.check(
        `login:ip:${ip}`,
        ctx.container.config.RATE_LIMIT_LOGIN_PER_MINUTE,
        60,
      );
      const rlAcct = await ctx.container.rateLimiter.check(
        `login:acct:${input.email.toLowerCase()}`,
        ctx.container.config.RATE_LIMIT_LOGIN_PER_MINUTE,
        60,
      );
      if (!rlIp.allowed || !rlAcct.allowed) {
        ctx.container.metrics.inc("rate_limit_hits_total", { op: "login" });
        throw new GraphQLError("Rate limit exceeded", { extensions: { code: "RATE_LIMITED" } });
      }
      await assertCaptcha(ctx, input.captchaToken);

      const result = await ctx.container.login.execute({
        email: input.email,
        password: input.password,
        userAgent: ctx.userAgent,
        ipAddress: ctx.ipAddress,
        slidingTtlSeconds: ctx.container.config.SESSION_SLIDING_TTL_SECONDS,
        absoluteTtlSeconds: ctx.container.config.SESSION_ABSOLUTE_TTL_SECONDS,
      });
      const hashes = securityHashes(ctx);
      if (!result.ok) {
        await appendSecurityEvent(ctx, {
          eventType: "auth.login.failure",
          ipHash: hashes.ipHash,
          userAgentHash: hashes.userAgentHash,
          metadata: { reason: "invalid_credentials" },
        });
        ctx.container.metrics.inc("auth_login_total", { status: "failure" });
        throw mapDomainErrorForLogin(result.error);
      }
      setSessionCookie(ctx, result.value.session.id);
      await appendSecurityEvent(ctx, {
        userId: result.value.user.id,
        eventType: "auth.login.success",
        ipHash: hashes.ipHash,
        userAgentHash: hashes.userAgentHash,
      });
      ctx.container.metrics.inc("auth_login_total", { status: "success" });
      return { user: mapUser(result.value.user, true) };
    },

    logout: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const result = await ctx.container.logout.execute(ctx.sessionId);
      assertOk(result);
      clearSessionCookie(ctx);
      return true;
    },

    logoutAll: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const result = await ctx.container.logoutAll.execute(ctx.user?.id ?? null);
      assertOk(result);
      clearSessionCookie(ctx);
      return true;
    },

    updateProfile: async (
      _: unknown,
      args: {
        displayName?: string | null;
        bio?: string | null;
        skills?: string[] | null;
        linkedInUrl?: string | null;
        githubUrl?: string | null;
        twitterUrl?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const result = await ctx.container.updateProfile.execute({
        userId: ctx.user?.id ?? null,
        displayName: args.displayName ?? undefined,
        bio: args.bio,
        skills: args.skills ?? undefined,
        linkedInUrl: args.linkedInUrl,
        githubUrl: args.githubUrl,
        twitterUrl: args.twitterUrl,
      });
      return mapUser(assertOk(result), true);
    },

    requestEmailVerificationCode: async (
      _: unknown,
      args: { email: string },
      ctx: GraphQLContext,
    ) => {
      const email = z.string().email().parse(args.email);
      const out = assertOk(
        await ctx.container.requestEmailVerificationCode.execute({
          email,
          ipAddress: ctx.ipAddress,
          userAgent: ctx.userAgent,
          sessionId: ctx.sessionId,
        }),
      );
      return codeRequestPayload(ctx, out.ok, out.challengeId);
    },

    verifyEmailCode: async (
      _: unknown,
      args: { challengeId: string; code: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          challengeId: z.string().uuid(),
          code: z.string().regex(/^\d{6}$/),
        })
        .parse(args);
      assertOk(
        await ctx.container.verifyEmailCode.execute({
          ...input,
          ipAddress: ctx.ipAddress,
          sessionId: ctx.sessionId,
        }),
      );
      return true;
    },

    requestPasswordResetCode: async (
      _: unknown,
      args: { email: string },
      ctx: GraphQLContext,
    ) => {
      const email = z.string().email().parse(args.email);
      const out = assertOk(
        await ctx.container.requestPasswordResetCode.execute({
          email,
          ipAddress: ctx.ipAddress,
          userAgent: ctx.userAgent,
          sessionId: ctx.sessionId,
        }),
      );
      return codeRequestPayload(ctx, out.ok, null);
    },

    verifyPasswordResetCode: async (
      _: unknown,
      args: { challengeId: string; code: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          challengeId: z.string().uuid(),
          code: z.string().regex(/^\d{6}$/),
        })
        .parse(args);
      return assertOk(
        await ctx.container.verifyPasswordResetCode.execute({
          ...input,
          ipAddress: ctx.ipAddress,
          sessionId: ctx.sessionId,
        }),
      );
    },

    completePasswordResetWithGrant: async (
      _: unknown,
      args: { resetGrant: string; newPassword: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          resetGrant: z.string().min(20),
          newPassword: z.string().min(10).max(1024),
        })
        .parse(args);
      assertOk(await ctx.container.completePasswordResetWithGrant.execute(input));
      return true;
    },

    setLastUsedOrganization: async (
      _: unknown,
      args: { orgId: string },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      assertOk(
        await ctx.container.setLastUsedOrganization.execute({
          sessionId: ctx.sessionId,
          userId: ctx.user?.id ?? null,
          orgId,
          slidingTtlSeconds: ctx.container.config.SESSION_SLIDING_TTL_SECONDS,
        }),
      );
      return true;
    },

    initiateOAuth: async (
      _: unknown,
      args: { provider: "GOOGLE" | "GITHUB" },
      ctx: GraphQLContext,
    ) => {
      const provider = z.enum(["GOOGLE", "GITHUB"]).parse(args.provider);
      return startOAuthFlow(ctx, provider, { intent: "LOGIN", linkUserId: null });
    },

    changePassword: async (
      _: unknown,
      args: { currentPassword: string; newPassword: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          currentPassword: z.string().min(1).max(1024),
          newPassword: z.string().min(10).max(1024),
        })
        .parse(args);
      const userId = requireUserId(ctx);

      // Throttled per account and IP: this endpoint verifies a password, so it is an
      // online guessing surface just like login.
      await assertIdentityRateLimit(ctx, "change_password", userId);

      const hashes = securityHashes(ctx);
      const result = await ctx.container.changePassword.execute({
        userId,
        currentSessionId: ctx.sessionId,
        currentPassword: input.currentPassword,
        newPassword: input.newPassword,
        userAgent: ctx.userAgent,
        ipAddress: ctx.ipAddress,
        ipHash: hashes.ipHash,
        userAgentHash: hashes.userAgentHash,
        slidingTtlSeconds: ctx.container.config.SESSION_SLIDING_TTL_SECONDS,
        absoluteTtlSeconds: ctx.container.config.SESSION_ABSOLUTE_TTL_SECONDS,
      });
      const output = assertOk(result);
      // The old cookie was just revoked; hand the caller its rotated replacement.
      setSessionCookie(ctx, output.session.id);
      return true;
    },

    revokeSession: async (
      _: unknown,
      args: { reference: string },
      ctx: GraphQLContext,
    ) => {
      const reference = z.string().regex(/^[0-9a-f]{64}$/).parse(args.reference);
      const userId = requireUserId(ctx);
      const hashes = securityHashes(ctx);
      const result = await ctx.container.revokeMySession.execute({
        userId,
        reference,
        currentSessionId: ctx.sessionId,
        ipHash: hashes.ipHash,
        userAgentHash: hashes.userAgentHash,
      });
      const output = assertOk(result);
      if (output.wasCurrent) {
        clearSessionCookie(ctx);
      }
      return true;
    },

    requestEmailChange: async (
      _: unknown,
      args: { newEmail: string; currentPassword?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          newEmail: z.string().email(),
          currentPassword: z.string().min(1).max(1024).nullable().optional(),
        })
        .parse(args);
      const userId = requireUserId(ctx);
      const hashes = securityHashes(ctx);
      const result = await ctx.container.requestEmailChange.execute({
        userId,
        newEmail: input.newEmail,
        currentPassword: input.currentPassword ?? null,
        sessionCreatedAt: ctx.sessionCreatedAt,
        sessionId: ctx.sessionId,
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
        ipHash: hashes.ipHash,
        userAgentHash: hashes.userAgentHash,
      });
      const output = assertOk(result);
      return {
        ok: output.ok,
        challengeId: output.challengeId,
        expiresAt: output.expiresAt.toISOString(),
        pendingEmailHint: maskEmail(input.newEmail.trim().toLowerCase()),
      };
    },

    confirmEmailChange: async (
      _: unknown,
      args: { challengeId: string; code: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          challengeId: z.string().uuid(),
          code: z.string().regex(/^\d{6}$/),
        })
        .parse(args);
      const userId = requireUserId(ctx);
      const hashes = securityHashes(ctx);
      const result = await ctx.container.confirmEmailChange.execute({
        userId,
        challengeId: input.challengeId,
        code: input.code,
        sessionId: ctx.sessionId,
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
        ipHash: hashes.ipHash,
        userAgentHash: hashes.userAgentHash,
        slidingTtlSeconds: ctx.container.config.SESSION_SLIDING_TTL_SECONDS,
        absoluteTtlSeconds: ctx.container.config.SESSION_ABSOLUTE_TTL_SECONDS,
      });
      const output = assertOk(result);
      setSessionCookie(ctx, output.session.id);

      const refreshed = await withRls(ctx, null, (tx) =>
        ctx.container.userRepository.findById(userId, tx),
      );
      if (!refreshed) {
        throw new GraphQLError("User not found", {
          extensions: { code: "NOT_FOUND" },
        });
      }
      return mapUser(refreshed, true);
    },

    linkOAuthProvider: async (
      _: unknown,
      args: { provider: "GOOGLE" | "GITHUB"; currentPassword?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          provider: z.enum(["GOOGLE", "GITHUB"]),
          currentPassword: z.string().min(1).max(1024).nullable().optional(),
        })
        .parse(args);
      const userId = requireUserId(ctx);

      // Recent auth is proven *before* the redirect, so the callback can trust the intent
      // baked into the state entry without re-prompting mid-flow.
      const proof = await ctx.container.recentAuthGuard.assertRecentAuth({
        user: ctx.user!,
        currentPassword: input.currentPassword ?? null,
        sessionCreatedAt: ctx.sessionCreatedAt,
        now: ctx.container.clock.now(),
      });
      assertOk(proof);

      return startOAuthFlow(ctx, input.provider, {
        intent: "LINK",
        linkUserId: userId,
      });
    },

    unlinkOAuthProvider: async (
      _: unknown,
      args: { provider: "GOOGLE" | "GITHUB"; currentPassword?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          provider: z.enum(["GOOGLE", "GITHUB"]),
          currentPassword: z.string().min(1).max(1024).nullable().optional(),
        })
        .parse(args);
      const userId = requireUserId(ctx);
      const hashes = securityHashes(ctx);
      assertOk(
        await ctx.container.unlinkOAuthProvider.execute({
          userId,
          provider: input.provider,
          currentPassword: input.currentPassword ?? null,
          sessionCreatedAt: ctx.sessionCreatedAt,
          ipHash: hashes.ipHash,
          userAgentHash: hashes.userAgentHash,
        }),
      );

      const providers = await withRls(ctx, null, (tx) =>
        ctx.container.userRepository.listOAuthAccounts(userId, tx),
      );
      const hasPassword = ctx.user!.passwordHash !== null;
      return {
        hasPassword,
        providers: providers.map((account) => ({
          provider: account.provider,
          linkedAt: account.createdAt.toISOString(),
        })),
        canUnlinkProvider: hasPassword || providers.length > 1,
      };
    },

    requestAccountDeletion: async (
      _: unknown,
      args: { reason?: string | null; currentPassword?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          reason: z.string().max(1000).nullable().optional(),
          currentPassword: z.string().min(1).max(1024).nullable().optional(),
        })
        .parse(args);
      const userId = requireUserId(ctx);
      const hashes = securityHashes(ctx);
      const result = await ctx.container.requestAccountDeletion.execute({
        userId,
        reason: input.reason ?? null,
        currentPassword: input.currentPassword ?? null,
        sessionCreatedAt: ctx.sessionCreatedAt,
        ipHash: hashes.ipHash,
        userAgentHash: hashes.userAgentHash,
      });
      const output = assertOk(result);
      return {
        pending: true,
        requestedAt: output.requestedAt.toISOString(),
        scheduledFor: output.scheduledFor.toISOString(),
      };
    },

    cancelAccountDeletion: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const userId = requireUserId(ctx);
      const hashes = securityHashes(ctx);
      assertOk(
        await ctx.container.cancelAccountDeletion.execute({
          userId,
          ipHash: hashes.ipHash,
          userAgentHash: hashes.userAgentHash,
        }),
      );
      return true;
    },
  },
};

/**
 * Shared authorize-URL construction for login and link flows.
 *
 * `intent` and `linkUserId` live in the server-side state entry, never in the redirect URL,
 * so a caller cannot promote a login callback into an account link.
 */
async function startOAuthFlow(
  ctx: GraphQLContext,
  provider: "GOOGLE" | "GITHUB",
  purpose: { intent: "LOGIN" | "LINK"; linkUserId: string | null },
): Promise<{ authorizationUrl: string; state: string }> {
  const state = generateSecureToken(16);
  // PKCE: high-entropy verifier; only the S256 challenge leaves the server.
  const codeVerifier = generateSecureToken(32);
  const { createHash } = await import("node:crypto");
  const codeChallenge = createHash("sha256").update(codeVerifier).digest("base64url");
  await ctx.container.cacheRedis.set(
    `oauth:state:${state}`,
    JSON.stringify({
      provider,
      codeVerifier,
      intent: purpose.intent,
      linkUserId: purpose.linkUserId,
      createdAt: Date.now(),
    }),
    "EX",
    600 as const,
  );
  const oauth =
    provider === "GOOGLE" ? ctx.container.googleOAuth : ctx.container.githubOAuth;
  return {
    authorizationUrl: oauth.getAuthorizationUrl({
      state,
      codeChallenge,
      codeChallengeMethod: "S256",
    }),
    state,
  };
}

/** Per-account and per-IP throttle for authenticated credential operations. */
async function assertIdentityRateLimit(
  ctx: GraphQLContext,
  operation: string,
  userId: string,
): Promise<void> {
  const perMinute = ctx.container.config.RATE_LIMIT_LOGIN_PER_MINUTE;
  const ip = ctx.ipAddress ?? "unknown";
  const [byUser, byIp] = await Promise.all([
    ctx.container.rateLimiter.check(`${operation}:user:${userId}`, perMinute, 60),
    ctx.container.rateLimiter.check(`${operation}:ip:${ip}`, perMinute, 60),
  ]);
  if (!byUser.allowed || !byIp.allowed) {
    ctx.container.metrics.inc("rate_limit_hits_total", { op: operation });
    throw new GraphQLError("Rate limit exceeded", {
      extensions: { code: "RATE_LIMITED" },
    });
  }
}

function codeRequestPayload(
  ctx: GraphQLContext,
  ok: true,
  challengeId: string | null,
) {
  const retryAfterSeconds = ctx.container.config.CODE_RATE_RESEND_SECONDS;
  return {
    ok,
    challengeId,
    retryAfterSeconds,
    nextRequestAt: new Date(
      ctx.container.clock.now().getTime() + retryAfterSeconds * 1000,
    ).toISOString(),
  };
}
