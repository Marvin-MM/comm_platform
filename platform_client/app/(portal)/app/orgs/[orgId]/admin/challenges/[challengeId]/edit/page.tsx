import { ChallengeEditForm } from "@/components/challenges/challenge-edit-form";
import { ChallengeRoundsEditor } from "@/components/challenges/challenge-rounds-editor";
import { ChallengeContentEditor } from "@/components/challenges/challenge-content-editor";
import { DeadlineChangeDialog } from "@/components/challenges/deadline-change-dialog";
import { RegistrationConfigurationEditor } from "@/components/challenges/registration-configuration-editor";
import { serverGraphql } from "@/lib/graphql/server-fetch";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";

type Props = {
  params: Promise<{ orgId: string; challengeId: string }>;
};

export default async function EditChallengePage({ params }: Props) {
  const { orgId, challengeId } = await params;
  const res = await serverGraphql<{
    challenge: {
      id: string;
      orgId: string;
      title: string;
      description: string | null;
      administrativeStatus: string;
      operationalPhase: string;
      visibility: string;
      timezone: string;
      registrationMode: string;
      registrationApprovalRequired: boolean;
      registrationOpensAt: string | null;
      registrationClosesAt: string | null;
      teamFormationOpensAt: string | null;
      teamFormationClosesAt: string | null;
      startsAt: string | null;
      endsAt: string | null;
      submissionDeadline: string | null;
      tags: string[];
      allowMultipleTeams: boolean;
      resultsPublic: boolean;
      submissionsPublic: boolean;
      maxTeamSize: number;
      scheduleVersion: number;
      version: number;
    } | null;
  }>(
    `query Challenge($id: ID!) {
      challenge(id: $id) {
        id orgId title description administrativeStatus operationalPhase
        visibility timezone registrationMode registrationApprovalRequired
        registrationOpensAt registrationClosesAt
        teamFormationOpensAt teamFormationClosesAt
        startsAt endsAt submissionDeadline tags
        allowMultipleTeams resultsPublic submissionsPublic
        maxTeamSize scheduleVersion version
      }
    }`,
    { variables: { id: challengeId }, withCredentials: true, revalidate: false },
  );

  const challenge = res.data?.challenge;
  if (!challenge || challenge.orgId !== orgId) notFound();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-xl font-bold">Edit challenge</h2>
        <div className="flex gap-2">
          <Button asChild size="sm" variant="outline">
            <Link
              href={`/app/orgs/${orgId}/admin/challenges/${challengeId}/rubric`}
            >
              Rubric
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link
              href={`/app/orgs/${orgId}/admin/challenges/${challengeId}/judges`}
            >
              Judges
            </Link>
          </Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Status: <strong>{challenge.administrativeStatus}</strong> · phase{" "}
        <strong>{challenge.operationalPhase}</strong> · version{" "}
        {challenge.version}
      </p>
      <ChallengeEditForm orgId={orgId} challenge={challenge} />
      <RegistrationConfigurationEditor
        orgId={orgId}
        challengeId={challengeId}
      />
      <ChallengeRoundsEditor
        orgId={orgId}
        challengeId={challengeId}
        challengeVersion={challenge.version}
        timezone={challenge.timezone}
      />

      {/*
        The deadline change is deliberately not part of the edit form above (§21.3). Moving a
        submission deadline notifies participants and cannot be undone in any way they
        experience as undone, so it gets its own workflow with a server-computed impact
        preview, a required reason and version-conflict handling — rather than being one more
        field someone can change by accident while fixing a typo in the description.
      */}
      <DeadlineChangeDialog
        orgId={orgId}
        challengeId={challengeId}
        currentDeadline={challenge.submissionDeadline ?? null}
        timezone={challenge.timezone}
      />

      <ChallengeContentEditor orgId={orgId} challengeId={challengeId} />
    </div>
  );
}
