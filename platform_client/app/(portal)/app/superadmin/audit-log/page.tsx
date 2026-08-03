import { PlatformAuditLogTable } from "@/components/audit/audit-log-table";

export default function SuperadminAuditLogPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight">
          Platform audit log
        </h1>
        <p className="text-muted-foreground">
          Cross-organization audit entries (superadmin only).
        </p>
      </div>
      <PlatformAuditLogTable />
    </div>
  );
}
