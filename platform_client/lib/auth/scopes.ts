export type OrgRole = "OWNER" | "ADMIN" | "STAFF" | "COMMUNITY_MEMBER";

export type Scope =
  | "public"
  | "authenticated"
  | "member"
  | "admin"
  | "superadmin";

const ROLE_RANK: Record<OrgRole, number> = {
  COMMUNITY_MEMBER: 1,
  STAFF: 2,
  ADMIN: 3,
  OWNER: 4,
};

export function isAdminRole(role: OrgRole | null | undefined): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function roleAtLeast(
  role: OrgRole | null | undefined,
  required: OrgRole,
): boolean {
  if (!role) return false;
  return ROLE_RANK[role] >= ROLE_RANK[required];
}

export function satisfiesScope(
  required: Scope,
  ctx: {
    authenticated: boolean;
    isSuperadmin: boolean;
    orgRole?: OrgRole | null;
  },
): boolean {
  switch (required) {
    case "public":
      return true;
    case "authenticated":
      return ctx.authenticated;
    case "member":
      return ctx.authenticated && (ctx.isSuperadmin || Boolean(ctx.orgRole));
    case "admin":
      return (
        ctx.authenticated &&
        (ctx.isSuperadmin || isAdminRole(ctx.orgRole ?? null))
      );
    case "superadmin":
      return ctx.authenticated && ctx.isSuperadmin;
    default:
      return false;
  }
}
