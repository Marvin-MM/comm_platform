"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Public error boundary (§30). Keeps the site header and footer, so a visitor who hits a
 * failure on a challenge page can still navigate rather than landing on a bare error screen.
 */
export default function PublicError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(
      JSON.stringify({ msg: "public_error_boundary", digest: error.digest }),
    );
  }, [error.digest]);

  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="font-heading text-page-title">This page could not be loaded</h1>
      <p className="mt-2 text-supporting text-muted-foreground">
        Something went wrong on our side. Try again in a moment.
      </p>
      {error.digest && (
        <p className="mt-2 text-caption text-muted-foreground">
          Reference <code className="font-mono">{error.digest}</code>
        </p>
      )}
      <div className="mt-6 flex justify-center gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button variant="outline" asChild>
          <Link href="/">Go home</Link>
        </Button>
      </div>
    </div>
  );
}
