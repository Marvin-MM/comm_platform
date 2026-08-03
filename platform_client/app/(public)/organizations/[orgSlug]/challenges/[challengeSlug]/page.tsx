import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  findPublicChallengeBySlug,
  PUBLISHED_RESULTS_QUERY,
  PUBLIC_ORG_QUERY,
  type OrgNode,
} from "@/lib/graphql/public-queries";
import { serverGraphql } from "@/lib/graphql/server-fetch";
import { StatusBadge } from "@/components/shared/status-badge";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { env } from "@/lib/env";
import { serializeJsonLd } from "@/lib/security/json-ld";
import { headers } from "next/headers";
import { getSession } from "@/lib/auth/session";
import { RegisterForChallenge } from "@/components/participation/register-for-challenge";

type Props = {
  params: Promise<{ orgSlug: string; challengeSlug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { orgSlug, challengeSlug } = await params;
  const challenge = await findPublicChallengeBySlug(challengeSlug, { orgSlug });
  if (!challenge) return { title: "Challenge not found" };
  return {
    title: challenge.title,
    description: challenge.description?.slice(0, 160) ?? undefined,
  };
}

export default async function OrgScopedChallengePage({ params }: Props) {
  const { orgSlug, challengeSlug } = await params;
  const challenge = await findPublicChallengeBySlug(challengeSlug, { orgSlug });
  if (!challenge) notFound();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const session = await getSession();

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

  type PublishedSnapshot = {
    id: string;
    versionNumber: number;
    publishedAt: string | null;
    entries: Array<{
      id: string;
      submissionId: string;
      aggregateScore: number;
      rank: number;
      disqualified: boolean;
    }>;
  };
  let snapshot: PublishedSnapshot | null = null;

  if (challenge.resultsPublic) {
    const result = await serverGraphql<{
      publishedResultSnapshot: PublishedSnapshot | null;
    }>(
      PUBLISHED_RESULTS_QUERY,
      {
        variables: { orgId: challenge.orgId, challengeId: challenge.id },
        tags: [`public:results:${challenge.id}`],
        revalidate: 300,
      },
    );
    snapshot = result.data?.publishedResultSnapshot ?? null;
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: challenge.title,
    description: challenge.description,
    startDate: challenge.startsAt,
    endDate: challenge.endsAt,
    url: `${env.NEXT_PUBLIC_APP_URL}/organizations/${orgSlug}/challenges/${challenge.slug}`,
    organizer: org
      ? {
          "@type": "Organization",
          name: org.name,
          url: `${env.NEXT_PUBLIC_APP_URL}/organizations/${org.slug}`,
        }
      : undefined,
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <script
        nonce={nonce}
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <div className="overflow-hidden rounded-2xl border bg-card">
        <div className="h-36 bg-gradient-to-br from-primary/25 via-primary/10 to-chart-3/20 sm:h-44" />
        <div className="space-y-4 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={challenge.operationalPhase} kind="challenge" />
            {challenge.submissionDeadline ? (
              <CountdownTimer
                target={challenge.submissionDeadline}
                label="Submission deadline"
              />
            ) : null}
          </div>
          <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
            {challenge.title}
          </h1>
          {org ? (
            <p className="text-muted-foreground">
              Hosted by{" "}
              <Link
                href={`/organizations/${org.slug}`}
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                {org.name}
              </Link>
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {challenge.tags.map((t) => (
              <Badge key={t} variant="secondary">
                {t}
              </Badge>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            {!session ? (
              <>
                <Button asChild>
                  <Link
                    href={`/register?next=${encodeURIComponent(`/organizations/${orgSlug}/challenges/${challengeSlug}`)}`}
                  >
                    Create account to participate
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link
                    href={`/login?next=${encodeURIComponent(`/organizations/${orgSlug}/challenges/${challengeSlug}`)}`}
                  >
                    Sign in
                  </Link>
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {session ? (
        <section className="mt-8 max-w-3xl" aria-labelledby="participate-heading">
          <h2 id="participate-heading" className="sr-only">
            Participate
          </h2>
          <RegisterForChallenge
            challengeId={challenge.id}
            registrationMode={challenge.registrationMode}
            operationalPhase={challenge.operationalPhase}
          />
        </section>
      ) : null}

      <article className="mt-10 max-w-3xl">
        <h2 className="font-heading text-xl font-semibold">About</h2>
        <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
          {challenge.description?.trim() || "No description provided."}
        </p>
      </article>

      {challenge.resultsPublic ? (
        <section className="mt-12">
          <h2 className="font-heading text-xl font-semibold">
            Official published results
          </h2>
          {!snapshot ? (
            <p className="mt-3 text-sm text-muted-foreground">
              No published result snapshot yet.
            </p>
          ) : (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-muted-foreground">
              Snapshot v{snapshot.versionNumber}
            </p>
            <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50">
                <tr>
                  <th className="px-4 py-3 font-medium">Rank</th>
                  <th className="px-4 py-3 font-medium">Score</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.entries.map((row) => (
                  <tr key={row.id} className="border-b last:border-0">
                    <td className="px-4 py-3 tabular-nums">{row.rank}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {row.disqualified
                        ? "Disqualified"
                        : row.aggregateScore.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
          )}
        </section>
      ) : null}
    </main>
  );
}
