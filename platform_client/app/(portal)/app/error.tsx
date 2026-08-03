"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/design-system/layout";

/**
 * Portal error boundary (§30).
 *
 * Scoped to the portal segment so a failure inside a workspace page keeps the header,
 * navigation and organization switcher on screen. Previously a single root boundary covered
 * all 53 pages, so any server-component failure deep in an admin screen destroyed the whole
 * shell and left the user with nowhere to go but the browser's back button.
 *
 * `digest` is the only identifier Next exposes for a server-side error; it is what support
 * needs to find the corresponding log line, so it is shown rather than swallowed. The message
 * itself is never rendered — it can carry internals.
 */
export default function PortalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Reported once per occurrence. The message is deliberately excluded.
    console.error(
      JSON.stringify({ msg: "portal_error_boundary", digest: error.digest }),
    );
  }, [error.digest]);

  return (
    <Surface tone="danger" className="mx-auto max-w-lg space-y-3 text-center">
      <h1 className="font-heading text-section-title text-status-danger-foreground">
        This page could not be loaded
      </h1>
      <p className="text-supporting text-status-danger-foreground">
        Something went wrong on our side. Your work has not been lost — nothing was saved from
        this screen.
      </p>
      {error.digest && (
        <p className="text-caption text-status-danger-foreground/80">
          Reference <code className="font-mono">{error.digest}</code> — quote this if you
          contact support.
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2 pt-1">
        <Button onClick={reset}>Try again</Button>
        <Button variant="outline" asChild>
          <Link href="/app">Back to My Work</Link>
        </Button>
      </div>
    </Surface>
  );
}
