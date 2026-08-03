import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import {
  getSession,
  membershipForOrg,
} from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/scopes";
import { serverGraphql } from "@/lib/backend/server-executor";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  params: Promise<{ orgId: string }>;
};

/**
 * The URL is the workspace source of truth. Backend authorization is verified
 * from membership/capability facts; last-used organization is preference only.
 */
export default async function OrgScopedLayout({ children, params }: Props) {
  const { orgId } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  const membership = membershipForOrg(session, orgId);
  if (!membership && !session.user.isSuperadmin) {
    return (
      <div
        className="rounded-xl border border-destructive/30 bg-destructive/5 p-6"
        role="alert"
      >
        <h2 className="font-semibold">Not a member of this organization</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          You do not have access to this workspace. Request an invite or return
          to your organizations.
        </p>
        <Link href="/app/orgs" className="mt-3 inline-block text-sm underline">
          My organizations
        </Link>
      </div>
    );
  }

  const orgRes = await serverGraphql<{
    organization: { id: string; name: string; status: string; slug?: string } | null;
  }>(
    `query Org($id: ID!) { organization(id: $id) { id name status slug } }`,
    { variables: { id: orgId }, withCredentials: true, revalidate: false },
  );
  const org = orgRes.data?.organization;
  const role = membership?.role;
  const canAdmin = session.user.isSuperadmin || isAdminRole(role);

  return (
    <div className="space-y-4">
      <Breadcrumbs
        items={[
          { label: "Orgs", href: "/app/orgs" },
          { label: org?.name ?? "Organization", href: `/app/orgs/${orgId}` },
        ]}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="font-heading text-xl font-bold tracking-tight">
            {org?.name ?? "Organization"}
          </h1>
          {role ? (
            <p className="text-sm text-muted-foreground">Your role: {role}</p>
          ) : null}
        </div>
        <nav className="flex flex-wrap gap-2 text-sm" aria-label="Org sections">
          <Link
            href={`/app/orgs/${orgId}`}
            className="rounded-md px-2 py-1 hover:bg-muted"
          >
            Home
          </Link>
          <Link
            href={`/app/orgs/${orgId}/announcements`}
            className="rounded-md px-2 py-1 hover:bg-muted"
          >
            Announcements
          </Link>
          {canAdmin ? (
            <Link
              href={`/app/orgs/${orgId}/admin`}
              className="rounded-md bg-primary/10 px-2 py-1 font-medium text-primary"
            >
              Admin
            </Link>
          ) : null}
        </nav>
      </div>
      {children}
    </div>
  );
}
