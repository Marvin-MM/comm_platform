"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import { useCreateChallengeMutation } from "@/lib/graphql/generated/hooks";
import { createChallengeSchema } from "@/lib/validation/domain";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function ChallengeCreateForm({ orgId }: { orgId: string }) {
  const router = useRouter();
  const mut = useCreateChallengeMutation({
    onSuccess: (data) => {
      toast.success("Draft challenge created");
      router.push(
        `/app/orgs/${orgId}/admin/challenges/${data.createChallenge.id}/edit`,
      );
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
        const values = {
          title: String(fd.get("title") ?? ""),
          slug: String(fd.get("slug") ?? ""),
          description: String(fd.get("description") ?? ""),
        };
        const parsed = createChallengeSchema.safeParse(values);
        if (!parsed.success) {
          toast.error(parsed.error.issues[0]?.message ?? "Invalid");
          return;
        }
        mut.mutate({
          orgId,
          title: parsed.data.title,
          slug: parsed.data.slug || undefined,
          description: parsed.data.description || undefined,
        });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" required minLength={2} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="slug">Slug (optional)</Label>
        <Input id="slug" name="slug" placeholder="my-challenge" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" name="description" rows={6} />
      </div>
      <Button type="submit" disabled={mut.isPending}>
        {mut.isPending ? "Creating…" : "Create draft"}
      </Button>
    </form>
  );
}
