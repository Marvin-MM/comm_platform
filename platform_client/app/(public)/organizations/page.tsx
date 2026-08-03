import type { Metadata } from "next";
import Link from "next/link";
import { OrgCard } from "@/components/organizations/org-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PUBLIC_ORGS_QUERY,
  type OrgNode,
} from "@/lib/graphql/public-queries";
import { serverGraphql } from "@/lib/graphql/server-fetch";

export const metadata: Metadata = {
  title: "Organizations",
  description: "Browse public organizations hosting innovation challenges.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function OrganizationsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const search = typeof sp.q === "string" ? sp.q : undefined;
  const after = typeof sp.after === "string" ? sp.after : undefined;

  const res = await serverGraphql<{
    publicOrganizations: {
      edges: Array<{ cursor: string; node: OrgNode }>;
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    };
  }>(PUBLIC_ORGS_QUERY, {
    variables: { search: search || null, after: after || null, first: 20 },
    tags: ["public:organizations"],
    revalidate: 60,
  });

  const edges = res.data?.publicOrganizations.edges ?? [];
  const pageInfo = res.data?.publicOrganizations.pageInfo;

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="font-heading text-3xl font-bold tracking-tight">
        Organizations
      </h1>
      <p className="mt-1 text-muted-foreground">
        Public directory of hosts running challenges on the platform.
      </p>

      <form className="mt-8 flex max-w-md gap-2" action="/organizations" method="get">
        <Input
          name="q"
          defaultValue={search}
          placeholder="Search organizations"
          aria-label="Search organizations"
        />
        <Button type="submit">Search</Button>
      </form>

      <section className="mt-8">
        {edges.length === 0 ? (
          <EmptyState
            title="No organizations found"
            description="Try a different search, or register your own organization."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {edges.map(({ node }) => (
              <OrgCard key={node.id} org={node} />
            ))}
          </div>
        )}
        {pageInfo?.hasNextPage && pageInfo.endCursor ? (
          <div className="mt-8 flex justify-center">
            <Button asChild variant="outline">
              <Link
                href={`/organizations?${new URLSearchParams({
                  ...(search ? { q: search } : {}),
                  after: pageInfo.endCursor,
                }).toString()}`}
              >
                Load more
              </Link>
            </Button>
          </div>
        ) : null}
      </section>
    </main>
  );
}
