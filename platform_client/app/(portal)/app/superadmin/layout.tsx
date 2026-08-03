import { getSession } from "@/lib/auth/session";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

export default async function SuperadminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.user.isSuperadmin) {
    return (
      <div
        className="rounded-xl border border-destructive/30 bg-destructive/5 p-6"
        role="alert"
      >
        <h2 className="font-semibold">Not authorized</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Superadmin tools require the isSuperadmin flag on your account.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2 border-b pb-3 text-sm" aria-label="Superadmin">
        <Link
          href="/app/superadmin/orgs"
          className="rounded-md px-3 py-1.5 hover:bg-muted"
        >
          Organizations
        </Link>
        <Link
          href="/app/superadmin/tickets"
          className="rounded-md px-3 py-1.5 hover:bg-muted"
        >
          Tickets
        </Link>
        <Link
          href="/app/superadmin/audit-log"
          className="rounded-md px-3 py-1.5 hover:bg-muted"
        >
          Audit log
        </Link>
      </nav>
      {children}
    </div>
  );
}
