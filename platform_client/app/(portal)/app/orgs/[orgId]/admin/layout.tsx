import { AdminNav } from "@/components/layout/admin-nav";
import { getSession, membershipForOrg } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/scopes";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  params: Promise<{ orgId: string }>;
};

export default async function AdminLayout({ children, params }: Props) {
  const { orgId } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  const membership = membershipForOrg(session, orgId);
  const allowed =
    session.user.isSuperadmin || isAdminRole(membership?.role ?? null);

  if (!allowed) {
    return (
      <div
        className="rounded-xl border border-destructive/30 bg-destructive/5 p-6"
        role="alert"
      >
        <h2 className="font-semibold">Not authorized</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Admin tools require OWNER or ADMIN role in this organization. The
          backend will also reject admin operations without that scope.
        </p>
      </div>
    );
  }

  // Compact density for the whole admin subtree (§14.1). These screens are scanned and
  // compared — more rows visible at once is worth more than breathing room.
  return (
    <div className="density-admin space-y-6">
      <AdminNav orgId={orgId} />
      {children}
    </div>
  );
}
