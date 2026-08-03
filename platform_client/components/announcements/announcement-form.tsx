"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import { useCreateAnnouncementMutation } from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { createAnnouncementSchema } from "@/lib/validation/domain";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function AnnouncementForm({ orgId }: { orgId: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const mut = useCreateAnnouncementMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: queryKeys.announcements(orgId),
      });
      toast.success("Announcement posted");
      router.push(`/app/orgs/${orgId}/announcements`);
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
          body: String(fd.get("body") ?? ""),
          challengeId: String(fd.get("challengeId") ?? "") || null,
        };
        const parsed = createAnnouncementSchema.safeParse(values);
        if (!parsed.success) {
          toast.error(parsed.error.issues[0]?.message ?? "Invalid");
          return;
        }
        mut.mutate({
          orgId,
          title: parsed.data.title,
          body: parsed.data.body,
          challengeId: parsed.data.challengeId || null,
        });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" required minLength={2} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="body">Body</Label>
        <Textarea id="body" name="body" rows={6} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="challengeId">Challenge ID (optional)</Label>
        <Input id="challengeId" name="challengeId" className="font-mono text-xs" />
      </div>
      <Button type="submit" disabled={mut.isPending}>
        {mut.isPending ? "Posting…" : "Post announcement"}
      </Button>
    </form>
  );
}
