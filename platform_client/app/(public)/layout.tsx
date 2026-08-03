import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import type { ReactNode } from "react";

/**
 * The public shell.
 *
 * Spacious density (§14.1): discovery is browsing rather than working, and a marketing-facing
 * page that reads like an admin table undersells what it is describing.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="density-public flex min-h-screen flex-col">
      <SiteHeader />
      <div id="main-content" tabIndex={-1} className="flex-1">
        {children}
      </div>
      <SiteFooter />
    </div>
  );
}
