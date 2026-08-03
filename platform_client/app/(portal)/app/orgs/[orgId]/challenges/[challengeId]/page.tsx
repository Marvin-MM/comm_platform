import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/shared/status-badge";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { SaveChallengeButton } from "@/components/challenges/save-challenge-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RegisterForChallenge } from "@/components/participation/register-for-challenge";
import { PublishedResults } from "@/components/results/published-results";
import { serverGraphql } from "@/lib/backend/server-executor";
import type { ChallengeNode } from "@/lib/graphql/public-queries";

type Props = {
  params: Promise<{ orgId: string; challengeId: string }>;
};

export default async function MemberChallengeDetailPage({ params }: Props) {
  const { orgId, challengeId } = await params;

  const res = await serverGraphql<{
    challenge: ChallengeNode | null;
    challengeOperationalPhase?: string | null;
  }>(
    `query Challenge($id: ID!, $orgId: ID!, $challengeId: ID!) {
      challenge(id: $id) {
        id orgId title slug description administrativeStatus operationalPhase
        visibility timezone registrationMode registrationApprovalRequired
        registrationOpensAt registrationClosesAt teamFormationOpensAt
        teamFormationClosesAt startsAt endsAt submissionDeadline tags
        allowMultipleTeams resultsPublic submissionsPublic maxTeamSize
        scheduleVersion version createdAt
      }
      challengeOperationalPhase(orgId: $orgId, challengeId: $challengeId)
    }`,
    {
      variables: { id: challengeId, orgId, challengeId },
      withCredentials: true,
      revalidate: false,
    },
  );

  const challenge = res.data?.challenge;
  if (!challenge || challenge.orgId !== orgId) notFound();

  const phase = res.data?.challengeOperationalPhase;
  const openForSubmit =
    challenge.operationalPhase === "SUBMISSIONS_OPEN" &&
    (!challenge.submissionDeadline ||
      new Date(challenge.submissionDeadline) > new Date());

  return (
    <div className="space-y-8 density-workspace">
      <header className="space-y-3 rounded-xl border bg-card p-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            status={challenge.operationalPhase}
            kind="challenge"
          />
          {phase ? (
            <span className="rounded-full border px-2 py-0.5 text-xs font-medium">
              Phase: {phase}
            </span>
          ) : null}
          {challenge.submissionDeadline ? (
            <CountdownTimer
              target={challenge.submissionDeadline}
              label="Deadline"
            />
          ) : null}
        </div>
        <h2 className="font-heading text-2xl font-bold tracking-tight">
          {challenge.title}
        </h2>
        {challenge.submissionDeadline ? (
          <p className="text-sm text-muted-foreground">
            Closes{" "}
            {new Date(challenge.submissionDeadline).toLocaleString(undefined, {
              dateStyle: "long",
              timeStyle: "short",
            })}{" "}
              ({challenge.timezone})
          </p>
        ) : null}
        <div className="flex flex-wrap gap-1.5">
          {challenge.tags.map((t) => (
            <Badge key={t} variant="secondary">
              {t}
            </Badge>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          {/* Saving is a lightweight, reversible action, so it sits alongside the primary
              actions rather than competing with them for emphasis (§17.3). */}
          <SaveChallengeButton challengeId={challengeId} />
          <Button asChild>
            <Link href={`/app/orgs/${orgId}/challenges/${challengeId}/teams`}>
              Teams & matchmaking
            </Link>
          </Button>
          {openForSubmit ? (
            <Button asChild variant="secondary">
              <Link
                href={`/app/orgs/${orgId}/challenges/${challengeId}/submit`}
              >
                Submission workspace
              </Link>
            </Button>
          ) : (
            <Button variant="secondary" disabled>
              Submissions closed
            </Button>
          )}
          <Button asChild variant="outline">
            <Link
              href={`/app/orgs/${orgId}/challenges/${challengeId}/leaderboard`}
            >
              Official results
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/app/orgs/${orgId}/challenges/${challengeId}/judge`}>
              Judge workspace
            </Link>
          </Button>
        </div>
      </header>

      <RegisterForChallenge
        challengeId={challengeId}
        registrationMode={challenge.registrationMode}
        operationalPhase={challenge.operationalPhase}
      />

      <article>
        <h3 className="font-semibold">Description</h3>
        <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
          {challenge.description?.trim() || "No description."}
        </p>
      </article>

      <section className="space-y-3">
        <h3 className="font-semibold">Published results</h3>
        <PublishedResults orgId={orgId} challengeId={challengeId} />
      </section>
    </div>
  );
}
