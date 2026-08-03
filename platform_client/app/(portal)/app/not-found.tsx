import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

/**
 * Portal not-found (§30).
 *
 * Rendered inside the portal shell, so someone who followed a stale link still has the
 * navigation to get somewhere useful. It deliberately does not distinguish "does not exist"
 * from "you cannot see it" — that difference is a disclosure about another tenant's data.
 */
export default function PortalNotFound() {
  return (
    <EmptyState
      title="Not found"
      description="This page does not exist, or you no longer have access to it."
      action={
        <Button asChild>
          <Link href="/app">Back to My Work</Link>
        </Button>
      }
    />
  );
}
