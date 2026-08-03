import { PortalShell } from "@/components/layout/portal-shell";
import { getSession } from "@/lib/auth/session";
import { fetchMyWork, hasJudgingWork } from "@/lib/work/my-work";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

export default async function PortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login?next=/app");
  }

  // Organization names now arrive with the memberships themselves. This previously fanned out
  // one `organization(id:)` query per membership, concurrently but still one round trip each,
  // on every authenticated page load.
  const orgNames = Object.fromEntries(
    session.memberships.map((membership) => [
      membership.orgId,
      membership.organizationName,
    ]),
  );

  // §15.4: the Judge area is only rendered for someone who has judging work. Derived from the
  // same aggregate the dashboard uses, so the nav cannot disagree with the page it links to.
  // A failure here must not take down the whole shell — the nav simply omits an optional area.
  let showJudging = false;
  try {
    showJudging = hasJudgingWork(await fetchMyWork());
  } catch {
    showJudging = false;
  }

  // A preference hint only; PortalShell derives workspace context from the URL.
  const activeOrgId = session.memberships[0]?.orgId ?? null;

  return (
    <PortalShell
      user={{
        displayName: session.user.displayName,
        isSuperadmin: session.user.isSuperadmin,
      }}
      activeOrgId={activeOrgId}
      orgNames={orgNames}
      showJudging={showJudging}
    >
      {children}
    </PortalShell>
  );
}
