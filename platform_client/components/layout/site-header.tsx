import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/auth/session";

export async function SiteHeader() {
  const session = await getSession();

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="font-heading text-lg font-semibold tracking-tight"
          >
            Innovate
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium md:flex" aria-label="Primary">
            <Link
              href="/challenges"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              Challenges
            </Link>
            <Link
              href="/organizations"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              Organizations
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-2">
          {session ? (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/app">Portal</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/app/orgs">My orgs</Link>
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register">Get started</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
