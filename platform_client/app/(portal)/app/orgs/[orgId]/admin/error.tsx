"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/design-system/layout";

/**
 * Admin subtree error boundary (§30).
 *
 * The deepest routes in the product. Scoping the boundary here keeps the admin navigation on
 * screen, so a failure on one admin screen does not cost the organizer their place in the
 * workspace.
 */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(JSON.stringify({ msg: "admin_error_boundary", digest: error.digest }));
  }, [error.digest]);

  return (
    <Surface tone="danger" className="space-y-3">
      <h2 className="font-heading text-section-title text-status-danger-foreground">
        This admin screen could not be loaded
      </h2>
      <p className="text-supporting text-status-danger-foreground">
        Nothing was changed. The rest of the workspace is still available from the navigation
        above.
      </p>
      {error.digest && (
        <p className="text-caption text-status-danger-foreground/80">
          Reference <code className="font-mono">{error.digest}</code>
        </p>
      )}
      <Button onClick={reset}>Try again</Button>
    </Surface>
  );
}
