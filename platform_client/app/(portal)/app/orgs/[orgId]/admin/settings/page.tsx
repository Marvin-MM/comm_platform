import { OrgSettingsForm } from "@/components/organizations/org-settings-form";
import { serverGraphql } from "@/lib/graphql/server-fetch";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ orgId: string }> };

export default async function OrgSettingsPage({ params }: Props) {
  const { orgId } = await params;
  const res = await serverGraphql<{
    organization: {
      id: string;
      name: string;
      description: string | null;
      logoUrl: string | null;
      visibility: "PUBLIC" | "PRIVATE";
    } | null;
  }>(
    `query Org($id: ID!) {
      organization(id: $id) {
        id name description logoUrl visibility
      }
    }`,
    { variables: { id: orgId }, withCredentials: true, revalidate: false },
  );

  const org = res.data?.organization;
  if (!org) notFound();

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h2 className="font-heading text-xl font-bold">Organization settings</h2>
      <OrgSettingsForm org={org} />
    </div>
  );
}
