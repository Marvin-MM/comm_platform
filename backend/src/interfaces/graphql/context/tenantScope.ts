import { GraphQLError } from "graphql";
import type { GraphQLContext } from "./GraphQLContext";

/** Authentication guard only. Resource and RLS policies resolve tenant access. */
export function assertAuthenticated(ctx: GraphQLContext): void {
  if (!ctx.user) {
    throw new GraphQLError("Not authenticated", {
      extensions: { code: "UNAUTHENTICATED" },
    });
  }
}
