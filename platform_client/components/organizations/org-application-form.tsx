"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import { useRegisterOrganizationMutation } from "@/lib/graphql/generated/hooks";
import { orgRegisterSchema } from "@/lib/validation/domain";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";

type Values = z.infer<typeof orgRegisterSchema>;

export function OrgApplicationForm() {
  const router = useRouter();
  const form = useForm<Values>({
    resolver: zodResolver(orgRegisterSchema),
    defaultValues: { name: "", slug: "", description: "" },
  });

  const mut = useRegisterOrganizationMutation({
    onSuccess: (data) => {
      toast.success("Application submitted — awaiting activation");
      router.push(`/app/orgs/${data.registerOrganization.id}`);
      router.refresh();
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  return (
    <form
      className="space-y-4 rounded-xl border bg-card p-6"
      onSubmit={form.handleSubmit((values) =>
        mut.mutate({
          name: values.name,
          slug: values.slug || undefined,
          description: values.description || undefined,
        }),
      )}
    >
      <div className="space-y-2">
        <Label htmlFor="name">Organization name</Label>
        <Input id="name" {...form.register("name")} />
        {form.formState.errors.name ? (
          <p className="text-sm text-destructive" role="alert">
            {form.formState.errors.name.message}
          </p>
        ) : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor="slug">Slug (optional)</Label>
        <Input id="slug" placeholder="acme-labs" {...form.register("slug")} />
        {form.formState.errors.slug ? (
          <p className="text-sm text-destructive" role="alert">
            {form.formState.errors.slug.message}
          </p>
        ) : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" rows={4} {...form.register("description")} />
      </div>
      <Button type="submit" disabled={mut.isPending}>
        {mut.isPending ? "Submitting…" : "Submit application"}
      </Button>
    </form>
  );
}
