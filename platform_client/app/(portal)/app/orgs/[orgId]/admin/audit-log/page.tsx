import { OrgAuditLogTable } from "@/components/audit/audit-log-table";

type Props = { params: Promise<{ orgId: string }> };

export default async function AuditLogPage({ params }: Props) {
  const { orgId } = await params;
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-heading text-xl font-bold">Audit log</h2>
        <p className="text-sm text-muted-foreground">
          Organization-scoped trail of consequential actions.
        </p>
      </div>
      <OrgAuditLogTable orgId={orgId} />
    </div>
  );
}
