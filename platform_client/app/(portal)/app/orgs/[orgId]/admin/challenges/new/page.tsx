import { ChallengeCreateForm } from "@/components/challenges/challenge-create-form";

type Props = { params: Promise<{ orgId: string }> };

export default async function NewChallengePage({ params }: Props) {
  const { orgId } = await params;
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h2 className="font-heading text-xl font-bold">Create challenge</h2>
      <ChallengeCreateForm orgId={orgId} />
    </div>
  );
}
