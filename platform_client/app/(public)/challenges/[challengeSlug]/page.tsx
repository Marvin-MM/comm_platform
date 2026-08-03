import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/shared/status-badge";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  findPublicChallengeBySlug,
  PUBLISHED_RESULTS_QUERY,
  PUBLIC_ORG_QUERY,
  type OrgNode,
} from "@/lib/graphql/public-queries";
import { serverGraphql } from "@/lib/graphql/server-fetch";
import { env } from "@/lib/env";
import { serializeJsonLd } from "@/lib/security/json-ld";
import { headers } from "next/headers";
import { getSession } from "@/lib/auth/session";
import { RegisterForChallenge } from "@/components/participation/register-for-challenge";

type Props = { params: Promise<{ challengeSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { challengeSlug } = await params;
  const challenge = await findPublicChallengeBySlug(challengeSlug);
  if (!challenge) return { title: "Challenge not found" };
  return {
    title: challenge.title,
    description:
      challenge.description?.slice(0, 160) ??
      `Public challenge: ${challenge.title}`,
    openGraph: {
      title: challenge.title,
      description: challenge.description?.slice(0, 160) ?? undefined,
    },
  };
}

export default async function PublicChallengeDetailPage({ params }: Props) {
  const { challengeSlug } = await params;
  const challenge = await findPublicChallengeBySlug(challengeSlug);
  if (!challenge) notFound();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const session = await getSession();

  const orgRes = await serverGraphql<{
    publicOrganization: OrgNode | null;
  }>(PUBLIC_ORG_QUERY, {
    variables: { id: challenge.orgId },
    tags: ["public:organizations"],
    revalidate: 300,
  });
  const org = orgRes.data?.publicOrganization;

  type PublishedSnapshot = {
    id: string;
    versionNumber: number;
    publishedAt: string | null;
    reason: string | null;
    entries: Array<{
      id: string;
      submissionId: string;
      aggregateScore: number;
      rank: number;
      judgeCount: number;
      disqualified: boolean;
    }>;
  };
  let snapshot: PublishedSnapshot | null = null;

  if (challenge.resultsPublic) {
    const result = await serverGraphql<{
      publishedResultSnapshot: PublishedSnapshot | null;
    }>(PUBLISHED_RESULTS_QUERY, {
      variables: { orgId: challenge.orgId, challengeId: challenge.id },
      tags: [`public:results:${challenge.id}`],
      revalidate: 300,
    });
    snapshot = result.data?.publishedResultSnapshot ?? null;
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: challenge.title,
    description: challenge.description,
    startDate: challenge.startsAt,
    endDate: challenge.endsAt,
    eventStatus: "https://schema.org/EventScheduled",
    url: `${env.NEXT_PUBLIC_APP_URL}/challenges/${challenge.slug}`,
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
                    href={`/register?next=${encodeURIComponent(`/challenges/${challengeSlug}`)}`}
                  >
                    Create account to participate
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link
                    href={`/login?next=${encodeURIComponent(`/challenges/${challengeSlug}`)}`}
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

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_280px]">
        <article className="prose prose-neutral dark:prose-invert max-w-none">
          <h2 className="font-heading text-xl font-semibold">About</h2>
          <p className="whitespace-pre-wrap text-muted-foreground">
            {challenge.description?.trim() || "No description provided."}
          </p>
        </article>

        <aside className="space-y-6">
          <section className="rounded-xl border bg-card p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Timeline
            </h2>
            <ol className="mt-4 space-y-4 border-l-2 border-primary/20 pl-4">
              {[
                { label: "Starts", at: challenge.startsAt },
                { label: "Submission deadline", at: challenge.submissionDeadline },
                { label: "Ends", at: challenge.endsAt },
              ].map((m) => (
                <li key={m.label}>
                  <p className="text-sm font-medium">{m.label}</p>
                  <p className="text-sm text-muted-foreground">
                    {m.at
                      ? new Date(m.at).toLocaleString(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })
                      : "TBD"}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-xl border bg-card p-5 text-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Details
            </h2>
            <dl className="mt-3 space-y-2">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Max team size</dt>
                <dd className="font-medium">{challenge.maxTeamSize}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Multiple teams</dt>
                <dd className="font-medium">
                  {challenge.allowMultipleTeams ? "Allowed" : "One per user"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Results</dt>
                <dd className="font-medium">
                  {challenge.resultsPublic ? "Public when published" : "Members only"}
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      {challenge.resultsPublic ? (
        <section className="mt-12">
          <h2 className="font-heading text-xl font-semibold">
            Official published results
          </h2>
          {!snapshot ? (
            <p className="mt-3 text-sm text-muted-foreground">
              No published results yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-muted-foreground">
                Snapshot v{snapshot.versionNumber}
                {snapshot.publishedAt
                  ? ` · published ${new Date(snapshot.publishedAt).toLocaleString()}`
                  : ""}
              </p>
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/50">
                  <tr>
                    <th className="px-4 py-3 font-medium">Rank</th>
                    <th className="px-4 py-3 font-medium">Submission</th>
                    <th className="px-4 py-3 font-medium">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.entries.map((row) => (
                    <tr key={row.id} className="border-b last:border-0">
                      <td className="px-4 py-3 tabular-nums">{row.rank}</td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {row.submissionId.slice(0, 8)}…
                      </td>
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
