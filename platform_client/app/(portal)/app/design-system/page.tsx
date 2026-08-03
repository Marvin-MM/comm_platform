import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { notFound } from "next/navigation";

export default function DesignSystemCatalogue() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="space-y-10">
      <div>
        <h1 className="font-heading text-2xl font-bold">
          Design-system catalogue
        </h1>
        <p className="text-muted-foreground">
          Development-only reference for semantic states and density.
        </p>
      </div>
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Actions</h2>
        <div className="flex flex-wrap gap-3">
          <Button>Primary action</Button>
          <Button variant="outline">Secondary action</Button>
          <Button variant="destructive">Consequential action</Button>
          <Button disabled>Unavailable action</Button>
        </div>
      </section>
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Status</h2>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status="DRAFT" kind="challenge" />
          <StatusBadge status="SUBMISSIONS_OPEN" kind="challenge" />
          <StatusBadge status="RESULTS_PUBLISHED" kind="challenge" />
          <StatusBadge status="SUSPENDED" kind="org" />
        </div>
      </section>
      <section className="max-w-lg space-y-3">
        <h2 className="text-lg font-semibold">Form field</h2>
        <Label htmlFor="catalogue-field">Visible label</Label>
        <Input
          id="catalogue-field"
          aria-describedby="catalogue-help"
          placeholder="Example value"
        />
        <p id="catalogue-help" className="text-sm text-muted-foreground">
          Supporting text explains format or consequence.
        </p>
      </section>
      <section className="grid gap-4 lg:grid-cols-2">
        <EmptyState
          title="No items"
          description="A specific empty state explains the next available action."
        />
        <ErrorState
          title="Could not load this section"
          message="Existing content remains visible while a section retries."
        />
      </section>
    </div>
  );
}
