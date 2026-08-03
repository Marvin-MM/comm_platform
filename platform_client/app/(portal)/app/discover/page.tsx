import Link from "next/link";
import { redirect } from "next/navigation";

import { SavedChallenges } from "@/components/challenges/saved-challenges";
import {
  Page,
  PageHeader,
  PageSections,
  Section,
  Surface,
} from "@/components/design-system/layout";
import { getSession } from "@/lib/auth/session";

export const metadata = { title: "Discover" };

/**
 * Discovery inside the authenticated shell (§15.2).
 *
 * The nav previously pointed "Discover" at the public `/challenges` page, which drops the
 * signed-in user out of the workspace entirely — the header, the organization switcher and
 * the notification indicator all disappear, and getting back means using the browser's back
 * button. Keeping discovery in the shell also lets it show the things only a signed-in user
 * has: saved challenges, and their own registration state on each card.
 */
export default async function DiscoverPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/app/discover");

  return (
    <Page density="public" width="wide" className="py-8">
      <PageSections>
        <PageHeader
          title="Discover"
          description="Find a challenge to enter, and keep track of the ones you are watching."
          actions={
            <Link
              href="/challenges"
              className="text-supporting underline underline-offset-4"
            >
              Browse all challenges
            </Link>
          }
        />

        <Section
          title="Saved"
          description="Challenges you saved. Saved items follow your account, not this device."
        >
          <SavedChallenges />
        </Section>

        <Section title="Browse">
          <Surface className="space-y-3">
            <p className="text-supporting text-muted-foreground">
              The full catalogue lives on the public challenge directory, where you can filter
              by organization, phase, track and deadline. Anything you save there appears above.
            </p>
            <Link
              href="/challenges"
              className="inline-flex text-supporting font-medium underline underline-offset-4"
            >
              Open the challenge directory
            </Link>
          </Surface>
        </Section>
      </PageSections>
    </Page>
  );
}
