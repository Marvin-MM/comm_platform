import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChallengeCard } from "@/components/challenges/challenge-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  PUBLIC_CHALLENGES_QUERY,
  PUBLIC_ORG_QUERY,
  type ChallengeNode,
  type OrgNode,
} from "@/lib/graphql/public-queries";
import { serverGraphql } from "@/lib/graphql/server-fetch";
import { Building2 } from "lucide-react";
import { env } from "@/lib/env";
import { serializeJsonLd } from "@/lib/security/json-ld";
import { headers } from "next/headers";

type Props = { params: Promise<{ orgSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { orgSlug } = await params;
  const res = await serverGraphql<{ publicOrganization: OrgNode | null }>(
    PUBLIC_ORG_QUERY,
    {
      variables: { slug: orgSlug },
      tags: [
        "public:organizations",
        `public:organization:${orgSlug}`,
      ],
      revalidate: 300,
    },
  );
  const org = res.data?.publicOrganization;
  if (!org) return { title: "Organization not found" };
  return {
    title: org.name,
    description: org.description?.slice(0, 160) ?? `${org.name} on Innovate`,
  };
}

export default async function PublicOrgProfilePage({ params }: Props) {
  const { orgSlug } = await params;
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const orgRes = await serverGraphql<{ publicOrganization: OrgNode | null }>(
    PUBLIC_ORG_QUERY,
    {
      variables: { slug: orgSlug },
      tags: [
        "public:organizations",
        `public:organization:${orgSlug}`,
      ],
      revalidate: 300,
    },
  );
  const org = orgRes.data?.publicOrganization;
  if (!org) notFound();

  const chRes = await serverGraphql<{
    publicChallenges: { edges: Array<{ node: ChallengeNode }> };
  }>(PUBLIC_CHALLENGES_QUERY, {
    variables: { orgId: org.id, first: 50 },
    tags: ["public:challenges", `public:organization:${orgSlug}`],
    revalidate: 300,
  });
  const challenges = chRes.data?.publicChallenges.edges.map((e) => e.node) ?? [];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: org.name,
    description: org.description,
    url: `${env.NEXT_PUBLIC_APP_URL}/organizations/${org.slug}`,
    logo: org.logoUrl ?? undefined,
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <script
        nonce={nonce}
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <header className="flex flex-col gap-6 rounded-2xl border bg-card p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted">
          {org.logoUrl ? (
            <Image
              src={org.logoUrl}
              alt={`${org.name} logo`}
              fill
              className="object-cover"
              sizes="80px"
            />
          ) : (
            <Building2 className="size-8 text-muted-foreground" aria-hidden />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-3xl font-bold tracking-tight">
              {org.name}
            </h1>
            <StatusBadge status={org.status} kind="org" />
          </div>
          {org.description ? (
            <p className="mt-2 max-w-2xl text-muted-foreground">
              {org.description}
            </p>
          ) : null}
          <p className="mt-2 text-sm text-muted-foreground">
            {org.visibility === "PUBLIC" ? "Public" : "Private"} organization
          </p>
        </div>
      </header>

      <section className="mt-10">
        <h2 className="font-heading text-xl font-semibold">Public challenges</h2>
        {challenges.length === 0 ? (
          <EmptyState
            className="mt-6"
            title="No public challenges"
            description="This organization has not published public challenges yet."
          />
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {challenges.map((c) => (
              <ChallengeCard
                key={c.id}
                challenge={{
                  ...c,
                  orgName: org.name,
                  orgSlug: org.slug,
                  href: `/organizations/${org.slug}/challenges/${c.slug}`,
                }}
              />
            ))}
          </div>
        )}
      </section>

      <p className="mt-10 text-sm text-muted-foreground">
        <Link href="/organizations" className="underline-offset-4 hover:underline">
          ← Back to directory
        </Link>
      </p>
    </main>
  );
}
