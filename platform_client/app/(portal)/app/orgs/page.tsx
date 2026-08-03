import Link from "next/link";
import { getSession } from "@/lib/auth/session";
import { serverGraphql } from "@/lib/graphql/server-fetch";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { redirect } from "next/navigation";

export default async function MyOrgsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const orgs = await Promise.all(
    session.memberships.map(async (m) => {
      const res = await serverGraphql<{
        organization: {
          id: string;
          name: string;
          slug: string;
          status: string;
          description: string | null;
        } | null;
      }>(
        `query Org($id: ID!) {
          organization(id: $id) {
            id name slug status description
          }
        }`,
        {
          variables: { id: m.orgId },
          withCredentials: true,
          revalidate: false,
        },
      );
      return {
        membership: m,
        org: res.data?.organization ?? null,
      };
    }),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">
            Your organizations
          </h1>
          <p className="text-muted-foreground">
            Switch context, manage memberships, or apply to host.
          </p>
        </div>
        <Button asChild>
          <Link href="/app/orgs/new">Register organization</Link>
        </Button>
      </div>

      {orgs.length === 0 ? (
        <EmptyState
          title="No organizations yet"
          description="Redeem an invite code or register a new organization."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link href="/app/orgs/new">Register org</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/organizations">Browse public orgs</Link>
              </Button>
            </div>
          }
        />
      ) : (
        <ul className="space-y-3">
          {orgs.map(({ membership, org }) => (
            <li
              key={membership.id}
              className="flex flex-col gap-3 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">
                    {org?.name ?? membership.orgId}
                  </p>
                  {org ? <StatusBadge status={org.status} kind="org" /> : null}
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                    {membership.role}
                  </span>
                </div>
                {org?.description ? (
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                    {org.description}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <Link href={`/app/orgs/${membership.orgId}`}>Open</Link>
                </Button>
                {(membership.role === "OWNER" ||
                  membership.role === "ADMIN") && (
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/app/orgs/${membership.orgId}/admin`}>
                      Admin
                    </Link>
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
