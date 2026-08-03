import { OrgApplicationForm } from "@/components/organizations/org-application-form";

export default function NewOrgPage() {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight">
          Register an organization
        </h1>
        <p className="text-muted-foreground">
          Applications start as pending activation. A superadmin must approve
          before you can publish challenges.
        </p>
      </div>
      <OrgApplicationForm />
    </div>
  );
}
