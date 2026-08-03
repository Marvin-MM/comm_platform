"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import { useUpdateOrganizationMutation } from "@/lib/graphql/generated/hooks";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function OrgSettingsForm({
  org,
}: {
  org: {
    id: string;
    name: string;
    description: string | null;
    logoUrl: string | null;
    visibility: "PUBLIC" | "PRIVATE";
  };
}) {
  const router = useRouter();
  const mut = useUpdateOrganizationMutation({
    onSuccess: () => {
      toast.success("Organization updated");
      router.refresh();
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  return (
    <form
      className="space-y-4 rounded-xl border bg-card p-6"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        mut.mutate({
          orgId: org.id,
          name: String(fd.get("name") ?? ""),
          description: String(fd.get("description") ?? "") || null,
          logoUrl: String(fd.get("logoUrl") ?? "") || null,
          visibility: String(fd.get("visibility") ?? "PUBLIC") as
            | "PUBLIC"
            | "PRIVATE",
        });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" defaultValue={org.name} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          name="description"
          rows={4}
          defaultValue={org.description ?? ""}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="logoUrl">Logo URL</Label>
        <Input
          id="logoUrl"
          name="logoUrl"
          type="url"
          defaultValue={org.logoUrl ?? ""}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="visibility">Visibility</Label>
        <select
          id="visibility"
          name="visibility"
          defaultValue={org.visibility}
          className="flex h-9 w-full rounded-md border bg-transparent px-3 text-sm"
        >
          <option value="PUBLIC">PUBLIC</option>
          <option value="PRIVATE">PRIVATE</option>
        </select>
      </div>
      <Button type="submit" disabled={mut.isPending}>
        Save settings
      </Button>
    </form>
  );
}
