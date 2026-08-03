import { AcceptTeamInvitation } from "@/components/invitations/accept-team-invitation";

export default async function AcceptTeamInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{
    invitationId?: string;
    token?: string;
    staged?: string;
  }>;
}) {
  const params = await searchParams;
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="font-heading text-2xl font-bold">Team invitation</h1>
      <div className="mt-5 space-y-4 rounded-xl border bg-card p-5">
        <AcceptTeamInvitation
          invitationId={params.invitationId}
          token={params.token}
          alreadyStaged={params.staged === "1"}
        />
      </div>
    </main>
  );
}
