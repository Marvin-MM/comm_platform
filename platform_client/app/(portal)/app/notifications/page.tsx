import { redirect } from "next/navigation";

import { NotificationFeed } from "@/components/notifications/notification-feed";
import { Page, PageHeader, PageSections } from "@/components/design-system/layout";
import { getSession } from "@/lib/auth/session";

export const metadata = { title: "Notifications" };

/**
 * The full notification history (§16).
 *
 * The header popover shows the most recent fifteen; this is where someone goes to find
 * something they dismissed, or to work through a backlog. Kept as its own route rather than a
 * taller popover because it is a destination, and a destination needs a URL.
 */
export default async function NotificationsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/app/notifications");

  return (
    <Page density="workspace" width="standard" className="py-8">
      <PageSections>
        <PageHeader
          title="Notifications"
          description="Decisions, invitations, announcements and deadlines from every organization."
        />
        <NotificationFeed />
      </PageSections>
    </Page>
  );
}
