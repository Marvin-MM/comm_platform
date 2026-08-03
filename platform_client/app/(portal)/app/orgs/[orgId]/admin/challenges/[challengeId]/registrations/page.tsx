import { RegistrationDecisions } from "@/components/participation/registration-decisions";

type Props = {
  params: Promise<{ orgId: string; challengeId: string }>;
};

export default async function ChallengeRegistrationsPage({
  params,
}: Props) {
  const { orgId, challengeId } = await params;
  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-heading text-xl font-bold">
          Registration decisions
        </h2>
        <p className="text-sm text-muted-foreground">
          Review challenge participation requests independently of
          organization membership.
        </p>
      </div>
      <RegistrationDecisions orgId={orgId} challengeId={challengeId} />
    </div>
  );
}
