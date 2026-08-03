import { AcceptDirectInvitation } from "@/components/invitations/accept-direct-invitation";
import { Button } from "@/components/ui/button";
import Link from "next/link";

type Props = {
  searchParams: Promise<{ token?: string }>;
};

export default async function AcceptInvitationPage({
  searchParams,
}: Props) {
  const { token } = await searchParams;
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="font-heading text-2xl font-bold">
        Organization invitation
      </h1>
      <div className="mt-5 rounded-xl border bg-card p-5">
        {token ? (
          <AcceptDirectInvitation initialToken={token} />
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              This invitation link is incomplete or has already been consumed.
            </p>
            <Button asChild variant="outline">
              <Link href="/app/orgs">View organizations</Link>
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
