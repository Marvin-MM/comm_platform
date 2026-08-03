import type { AppContainer } from "../../../composition-root/container";
import type { User } from "../../../domain/identity/entities/User";
import type { GraphQLContext } from "./GraphQLContext";
import { createLoaders } from "../dataloaders/createLoaders";

export async function buildGraphQLContext(
  request: Request,
  container: AppContainer,
): Promise<GraphQLContext> {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const sessionId = parseCookie(cookieHeader, container.config.SESSION_COOKIE_NAME);
  const ipAddress =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    null;
  const userAgent = request.headers.get("user-agent");

  let user: User | null = null;
  let isSuperadmin = false;
  let platformRole: "USER" | "SUPPORT" | "SUPERADMIN" = "USER";
  let resolvedSessionId: string | null = null;
  let sessionCreatedAt: Date | null = null;

  if (sessionId) {
    const session = await container.sessionStore.get(sessionId);
    const now = container.clock.now();
    if (session && !session.isExpired(now)) {
      resolvedSessionId = session.id;
      sessionCreatedAt = session.createdAt;
      await container.sessionStore.touchAndSave(
        session,
        now,
        container.config.SESSION_SLIDING_TTL_SECONDS,
      );
      user = await container.unitOfWork.run(
        {
          userId: session.userId,
          orgId: null,
          isSuperadmin: false,
        },
        async (tx) => container.userRepository.findById(session.userId, tx),
      );
      isSuperadmin = user?.isSuperadmin ?? false;
      platformRole = user?.platformRole ?? "USER";
    }
  }

  return {
    container,
    sessionId: resolvedSessionId,
    sessionCreatedAt,
    user,
    isSuperadmin,
    platformRole,
    ipAddress,
    userAgent,
    request,
    loaders: createLoaders(container),
  };
}

function parseCookie(header: string, name: string): string | null {
  const parts = header.split(";").map((p) => p.trim());
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq);
    if (key === name) {
      return decodeURIComponent(part.slice(eq + 1));
    }
  }
  return null;
}
