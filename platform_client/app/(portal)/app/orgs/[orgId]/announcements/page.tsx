import { AnnouncementFeed } from "@/components/announcements/announcement-feed";
import { getSession, membershipForOrg } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/scopes";
import Link from "next/link";
import { Button } from "@/components/ui/button";

type Props = { params: Promise<{ orgId: string }> };

export default async function AnnouncementsPage({ params }: Props) {
  const { orgId } = await params;
  const session = await getSession();
  const membership = session ? membershipForOrg(session, orgId) : null;
  const canManage =
    Boolean(session?.user.isSuperadmin) || isAdminRole(membership?.role);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-xl font-bold">Announcements</h2>
        {canManage ? (
          <Button asChild size="sm">
            <Link href={`/app/orgs/${orgId}/admin/announcements/new`}>
              New announcement
            </Link>
          </Button>
        ) : null}
      </div>
      <AnnouncementFeed orgId={orgId} canManage={canManage} />
    </div>
  );
}
