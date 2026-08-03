import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-muted/40">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <p className="font-heading text-lg font-semibold">Innovate</p>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            The innovation management platform for organizations running
            challenges, hackathons, and open innovation programs.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold">Discover</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/challenges" className="hover:text-foreground">
                Challenges
              </Link>
            </li>
            <li>
              <Link href="/organizations" className="hover:text-foreground">
                Organizations
              </Link>
            </li>
            <li>
              <Link href="/register" className="hover:text-foreground">
                Create account
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">Legal</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/legal/terms" className="hover:text-foreground">
                Terms
              </Link>
            </li>
            <li>
              <Link href="/legal/privacy" className="hover:text-foreground">
                Privacy
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/60 py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Innovation Management Platform
      </div>
    </footer>
  );
}
