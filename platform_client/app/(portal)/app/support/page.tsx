import { SupportClient } from "@/components/support/support-client";

export default function SupportPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight">
          Support
        </h1>
        <p className="text-muted-foreground">
          Submit a ticket and track status of previous requests.
        </p>
      </div>
      <SupportClient />
    </div>
  );
}
