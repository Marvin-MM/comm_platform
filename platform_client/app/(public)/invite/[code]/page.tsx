import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { serverGraphql } from "@/lib/graphql/server-fetch";
import { InviteRedeemButton } from "./redeem-button";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Organization invite" };

const CHECK = /* GraphQL */ `
  query CheckInvitationCode($code: String!) {
    checkInvitationCode(code: $code) {
      valid
      orgName
    }
  }
`;

type Props = { params: Promise<{ code: string }> };

export default async function InviteLandingPage({ params }: Props) {
  const { code } = await params;
  const session = await getSession();
  const res = await serverGraphql<{
    checkInvitationCode: { valid: boolean; orgName: string | null };
  }>(CHECK, {
    variables: { code },
    revalidate: false,
  });

  const result = res.data?.checkInvitationCode;
  const valid = result?.valid ?? false;
  const orgName = result?.orgName;

  return (
    <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle>Organization invitation</CardTitle>
          <CardDescription>
            {valid
              ? `You have been invited to join ${orgName ?? "an organization"}.`
              : "This invitation code is invalid or expired."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!valid ? (
            <Button asChild variant="outline" className="w-full">
              <Link href="/">Go home</Link>
            </Button>
          ) : session ? (
            <InviteRedeemButton code={code} />
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">
                Sign in or create an account to redeem this invite.
              </p>
              <Button asChild>
                <Link href={`/login?next=${encodeURIComponent(`/invite/${code}`)}`}>
                  Sign in to join
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href={`/register?next=${encodeURIComponent(`/invite/${code}`)}`}>
                  Create account
                </Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
