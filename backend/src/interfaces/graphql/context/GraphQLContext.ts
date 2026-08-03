import type { User } from "../../../domain/identity/entities/User";
import type { AppContainer } from "../../../composition-root/container";
import type { GraphQLLoaders } from "../dataloaders/createLoaders";

export interface GraphQLContext {
  readonly container: AppContainer;
  readonly sessionId: string | null;
  /**
   * When the current session first authenticated. Drives the recent-auth window for
   * sensitive identity changes on accounts with no password to re-enter (§9.2, §10.8).
   */
  readonly sessionCreatedAt: Date | null;
  readonly user: User | null;
  readonly isSuperadmin: boolean;
  readonly platformRole: "USER" | "SUPPORT" | "SUPERADMIN";
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
  readonly request: Request;
  readonly loaders: GraphQLLoaders;
}

export type ActorContext = {
  readonly userId: string | null;
  readonly orgId: string | null;
  readonly isSuperadmin: boolean;
  readonly sessionId: string | null;
};

export function actorFromContext(ctx: GraphQLContext): ActorContext {
  return {
    userId: ctx.user?.id ?? null,
    orgId: null,
    isSuperadmin: ctx.isSuperadmin,
    sessionId: ctx.sessionId,
  };
}
