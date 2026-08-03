import { JudgesAdmin } from "@/components/judging/judges-admin";
import { ScorecardAdmin } from "@/components/judging/scorecard-admin";

type Props = {
  params: Promise<{ orgId: string; challengeId: string }>;
};

export default async function JudgesPage({ params }: Props) {
  const { orgId, challengeId } = await params;
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-heading text-xl font-bold">Judge assignment</h2>
        <p className="text-sm text-muted-foreground">
          Assign members as judges for the challenge or a specific submission.
          Backend enforces assignment when scores are submitted.
        </p>
      </div>
      <JudgesAdmin orgId={orgId} challengeId={challengeId} />
      <ScorecardAdmin orgId={orgId} challengeId={challengeId} />
    </div>
  );
}
