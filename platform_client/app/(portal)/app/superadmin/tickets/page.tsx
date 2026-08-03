import { SuperadminTickets } from "@/components/support/superadmin-tickets";

export default function SuperadminTicketsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight">
          Support queue
        </h1>
        <p className="text-muted-foreground">
          Platform-wide tickets — update status and internal notes.
        </p>
      </div>
      <SuperadminTickets />
    </div>
  );
}
