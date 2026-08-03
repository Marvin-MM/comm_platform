import type { GraphQLContext } from "./GraphQLContext";
import type { Transaction } from "../../../domain/shared-kernel/ports/UnitOfWork";

/**
 * Run a repository read/write under transaction-local RLS settings.
 * A supplied org id is bound only after the authenticated user is verified as
 * an active member. Otherwise org context stays unset and public/user-scoped
 * policies decide access.
 */
export async function withRls<T>(
  ctx: GraphQLContext,
  orgId: string | null,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  const userId = ctx.user?.id ?? null;
  let verifiedOrgId: string | null = null;

  if (orgId && ctx.isSuperadmin) {
    verifiedOrgId = orgId;
  } else if (orgId && userId) {
    const membership = await ctx.container.unitOfWork.run(
      {
        userId,
        orgId: null,
        isSuperadmin: false,
      },
      (tx) => ctx.container.membershipRepository.findByOrgAndUser(orgId, userId, tx),
    );
    if (membership?.active) {
      verifiedOrgId = orgId;
    }
  }

  return ctx.container.unitOfWork.run(
    {
      userId,
      orgId: verifiedOrgId,
      isSuperadmin: ctx.isSuperadmin,
    },
    work,
  );
}
