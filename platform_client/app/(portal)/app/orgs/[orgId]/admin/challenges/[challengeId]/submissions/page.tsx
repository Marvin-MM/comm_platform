import { AdminSubmissionsClient } from "@/components/submissions/admin-submissions-client";

type Props = {
  params: Promise<{ orgId: string; challengeId: string }>;
};

export default async function AdminSubmissionsPage({ params }: Props) {
  const { orgId, challengeId } = await params;
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-heading text-xl font-bold">Submissions</h2>
        <p className="text-sm text-muted-foreground">
          Review team submissions. Admin override edit is audited and distinct
          from normal member edits.
        </p>
      </div>
      <AdminSubmissionsClient orgId={orgId} challengeId={challengeId} />
    </div>
  );
}
