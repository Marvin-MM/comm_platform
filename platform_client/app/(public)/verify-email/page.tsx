import type { Metadata } from "next";
import { VerifyEmailForm } from "@/components/auth/auth-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Verify email" };

export default async function VerifyEmailPage() {
  const session = await getSession();
  return (
    <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle>Verify your email</CardTitle>
          <CardDescription>
            Confirm ownership with a 6-digit code to unlock organization
            features.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <VerifyEmailForm defaultEmail={session?.user.email ?? undefined} />
        </CardContent>
      </Card>
    </main>
  );
}
