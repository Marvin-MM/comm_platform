import { redirect } from "next/navigation";

import { AccountDeletion } from "@/components/auth/account-deletion";
import { ChangePassword } from "@/components/auth/change-password";
import { ConnectedAccounts } from "@/components/auth/connected-accounts";
import { EmailChange } from "@/components/auth/email-change";
import { SessionManagement } from "@/components/auth/session-management";
import { ProfileForm } from "@/components/account/profile-form";
import {
  Page,
  PageHeader,
  PageSections,
  Section,
} from "@/components/design-system/layout";
import { getSession } from "@/lib/auth/session";
import { authenticatedServerGraphql, assertData } from "@/lib/backend/server-executor";

const LOGIN_METHODS_QUERY = /* GraphQL */ `
  query SettingsLoginMethods {
    myLoginMethods {
      hasPassword
    }
  }
`;

export const metadata = {
  title: "Settings",
};

/**
 * Account settings (§18.6).
 *
 * Replaces a 24-line profile page that offered a display name and a "sign out everywhere"
 * button. Six capabilities were already in the schema and unreachable: password change,
 * device listing and per-device revocation, email change, provider link/unlink, and account
 * deletion.
 *
 * Rendered as one scrolling page with anchored sections rather than tabs. Everything here is
 * a settings task someone arrives at with a specific intent, and tabs would hide the
 * consequential ones — the deletion section in particular should not require discovering a
 * tab labelled "Danger".
 */
export default async function SettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/app/settings");

  // Whether the account has a password decides whether the re-auth prompts ask for one. An
  // OAuth-only account has nothing to re-enter, and prompting for a password it does not have
  // is an unpassable gate.
  const methods = await authenticatedServerGraphql<{
    myLoginMethods: { hasPassword: boolean } | null;
  }>(LOGIN_METHODS_QUERY, {});
  const hasPassword = assertData(methods, "settings login methods").myLoginMethods?.hasPassword ?? false;

  return (
    <Page density="workspace" width="standard" className="py-8">
      <PageSections>
        <PageHeader
          title="Settings"
          description="Your profile, how you sign in, and what happens to your account."
        />

        <Section title="Profile" headingLevel={2}>
          <ProfileForm user={session.user} />
        </Section>

        <Section title="Sign-in and security" headingLevel={2}>
          <div className="space-y-4">
            <EmailChange
              currentEmail={session.user.email ?? "—"}
              pendingEmailHint={session.user.pendingEmailHint}
              hasPassword={hasPassword}
            />
            <ChangePassword />
            <ConnectedAccounts />
            <SessionManagement />
          </div>
        </Section>

        <Section
          title="Account"
          description="Consequential and hard to undo. Read what each one does before continuing."
          headingLevel={2}
        >
          <AccountDeletion
            status={session.user.accountDeletion}
            hasPassword={hasPassword}
          />
        </Section>
      </PageSections>
    </Page>
  );
}
