import { MembersAdmin } from "@/components/organizations/members-admin";

type Props = { params: Promise<{ orgId: string }> };

export default async function MembersPage({ params }: Props) {
  const { orgId } = await params;
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-heading text-xl font-bold">Members</h2>
        <p className="text-sm text-muted-foreground">
          Change roles or remove members. Last-owner protections are enforced by
          the backend.
        </p>
      </div>
      <MembersAdmin orgId={orgId} />
    </div>
  );
}
