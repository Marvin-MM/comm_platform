"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { suffix: "", label: "Dashboard" },
  { suffix: "/members", label: "Members" },
  { suffix: "/invitations", label: "Invitations" },
  { suffix: "/challenges", label: "Challenges" },
  { suffix: "/announcements/new", label: "Announce" },
  { suffix: "/analytics", label: "Analytics" },
  { suffix: "/audit-log", label: "Audit log" },
  { suffix: "/settings", label: "Settings" },
];

export function AdminNav({ orgId }: { orgId: string }) {
  const pathname = usePathname();
  const base = `/app/orgs/${orgId}/admin`;

  return (
    <nav
      className="flex flex-wrap gap-1 border-b pb-3"
      aria-label="Admin navigation"
    >
      {LINKS.map((link) => {
        const href = `${base}${link.suffix}`;
        const active =
          link.suffix === ""
            ? pathname === base
            : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
