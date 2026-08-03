"use client";

import Link from "next/link";
import { clearPrivateQueries } from "@/lib/backend/query-keys";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  useLogoutMutation,
  useMyMembershipsQuery,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { broadcastSession, subscribeSession } from "@/lib/auth/session-events";
import { mapGraphqlError } from "@/lib/backend/errors";
import { useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Compass,
  Gavel,
  LayoutDashboard,
  LogOut,
  LifeBuoy,
  Menu,
  Rocket,
  Settings,
  User,
  Shield,
} from "lucide-react";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useEffect, useState, type ReactNode } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

type PortalShellProps = {
  children: ReactNode;
  user: {
    displayName: string;
    isSuperadmin: boolean;
  };
  activeOrgId?: string | null;
  orgNames?: Record<string, string>;
  /**
   * Whether this user has judging work. Computed on the server from the same `myWork` the
   * dashboard uses, so the nav cannot disagree with the page it links to.
   */
  showJudging?: boolean;
};

/**
 * Primary navigation (§15, §16).
 *
 * Changes from the previous model, each for a reason:
 *  - **Participate** is new. `myWork` already returned registrations, teams and submissions;
 *    there was nowhere to see them as lists.
 *  - **Judge** is new and conditional. §15.4: do not render an area for someone who has no
 *    work in it — an always-present empty section teaches people to ignore that part of the
 *    nav.
 *  - **Discover** now points inside the shell. It previously linked to the public
 *    `/challenges`, which drops a signed-in user out of the workspace entirely.
 *  - **Profile** and **Support** left the primary rail for the account menu. They are
 *    occasional destinations, not peers of the work someone came here to do.
 */
const NAV: ReadonlyArray<{
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  /** Shown in the mobile bottom bar. Four is the most that stays tappable on a small screen. */
  primary?: boolean;
}> = [
  { href: "/app", label: "My Work", icon: LayoutDashboard, primary: true },
  { href: "/app/participate", label: "Participate", icon: Rocket, primary: true },
  { href: "/app/discover", label: "Discover", icon: Compass, primary: true },
  { href: "/app/orgs", label: "Organizations", icon: Building2, primary: true },
];

export function PortalShell({
  children,
  user,
  activeOrgId,
  orgNames = {},
  showJudging = false,
}: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const urlOrgId =
    pathname.match(/^\/app\/orgs\/([^/]+)/)?.[1] ?? null;

  const membershipsQuery = useMyMembershipsQuery(undefined, {
    queryKey: queryKeys.myMemberships,
  });
  const memberships =
    membershipsQuery.data?.myMemberships?.filter(
      (membership) => membership.status === "ACTIVE",
    ) ?? [];

  useEffect(() => {
    return subscribeSession((ev) => {
      if (
        ev.type === "logout" ||
        ev.type === "session-expired" ||
        ev.type === "security-change"
      ) {
        void qc.cancelQueries();
        clearPrivateQueries(qc);
        router.push(
          ev.type === "session-expired"
            ? "/login?next=/app"
            : "/login",
        );
        router.refresh();
      }
    });
  }, [qc, router]);

  const logout = useLogoutMutation({
    onSuccess: async () => {
      broadcastSession({ type: "logout" });
      await qc.cancelQueries();
      clearPrivateQueries(qc);
      router.push("/login");
      router.refresh();
    },
    onError: (err: unknown) => toast.error(mapGraphqlError(err)),
  });

  // "My Work" is an exact match; every other entry owns its subtree. Without the exact test
  // "/app" would be active on every page in the portal.
  const isActive = (href: string) =>
    href === "/app" ? pathname === "/app" : pathname.startsWith(href);

  const items = [
    ...NAV,
    ...(showJudging
      ? [{ href: "/app/judge", label: "Judging", icon: Gavel, primary: false }]
      : []),
    ...(user.isSuperadmin
      ? [{ href: "/app/superadmin/orgs", label: "Platform", icon: Shield, primary: false }]
      : []),
  ];

  const nav = (
    <nav className="flex flex-col gap-1" aria-label="Portal">
      {items.map((item) => {
        const active = isActive(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            // `aria-current` rather than colour alone: the active item has to be announced,
            // not only visible (§31).
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-lg px-3 py-2 text-supporting font-medium transition-colors",
              active
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  // The workspace density is the default for the whole portal. An area that needs another —
  // admin tables, the judge workspace — overrides it on its own layout or page, and the
  // nearest ancestor wins because these are plain CSS custom properties.
  return (
    <div className="density-workspace min-h-screen bg-muted/20">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label="Open menu"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72">
              <SheetHeader>
                <SheetTitle>Menu</SheetTitle>
              </SheetHeader>
              <div className="mt-6">{nav}</div>
            </SheetContent>
          </Sheet>

          <Link href="/app" className="font-semibold tracking-tight">
            Innovate
          </Link>

          <div className="ml-auto flex items-center gap-2">
            {memberships.length > 0 ? (
              <Select
                value={urlOrgId ?? activeOrgId ?? undefined}
                onValueChange={(orgId) => {
                  // The URL owns tenant context. The target layout verifies
                  // membership before any private workspace data is rendered.
                  router.push(`/app/orgs/${orgId}`);
                }}
              >
                <SelectTrigger className="w-[160px] sm:w-[200px]" size="sm">
                  <SelectValue placeholder="Switch org" />
                </SelectTrigger>
                <SelectContent>
                  {memberships.map((m) => (
                    <SelectItem key={m.orgId} value={m.orgId}>
                      {orgNames[m.orgId] ?? `Org ${m.orgId.slice(0, 8)}…`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
            <NotificationCenter />
            <ThemeToggle />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Account menu for ${user.displayName}`}
                >
                  <User className="size-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate font-normal">
                  <span className="block text-caption text-muted-foreground">
                    Signed in as
                  </span>
                  <span className="block truncate font-medium">{user.displayName}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/app/settings" className="gap-2">
                    <Settings className="size-4" aria-hidden="true" />
                    Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/app/support" className="gap-2">
                    <LifeBuoy className="size-4" aria-hidden="true" />
                    Support
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={logout.isPending}
                  onSelect={() => logout.mutate({})}
                  className="gap-2"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-8 px-4 py-6">
        <aside className="hidden w-52 shrink-0 md:block">
          <div className="sticky top-20">{nav}</div>
        </aside>
        <main
          id="main-content"
          tabIndex={-1}
          // Bottom padding on small screens so the last row of content is not covered by the
          // fixed bottom bar, plus the safe-area inset for devices with a home indicator.
          className="min-w-0 flex-1 pb-24 md:pb-0"
        >
          {children}
        </main>
      </div>

      {/*
        Mobile primary navigation (§16).

        A bottom bar rather than a shrunken sidebar: the four things a participant does most
        are one thumb-reach away, and the drawer stays available for everything else. Hidden
        from `md` up, where the sidebar is always visible and a duplicate would be noise.
      */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="mx-auto flex max-w-md">
          {items
            .filter((item) => item.primary)
            .map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;
              return (
                <li key={item.href} className="flex-1">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    // 56px tall: comfortably past the WCAG 2.2 target minimum, and tall
                    // enough that the label under the icon stays legible.
                    className={cn(
                      "flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
                      active
                        ? "text-primary"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
        </ul>
      </nav>
    </div>
  );
}
