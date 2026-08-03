import { InvitationsAdmin } from "@/components/invitations/invitations-admin";

type Props = { params: Promise<{ orgId: string }> };

export default async function InvitationsPage({ params }: Props) {
  const { orgId } = await params;
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-heading text-xl font-bold">Invitations</h2>
        <p className="text-sm text-muted-foreground">
          Create invite codes and send direct email invitations.
        </p>
      </div>
      <InvitationsAdmin orgId={orgId} />
    </div>
  );
}
