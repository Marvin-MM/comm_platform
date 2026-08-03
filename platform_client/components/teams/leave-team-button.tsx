"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useLeaveTeamMutation,
  useRemoveTeamMemberMutation,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

export function LeaveTeamButton({
  orgId,
  teamId,
  challengeId,
}: {
  orgId: string;
  teamId: string;
  challengeId: string;
}) {
  const [open, setOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [memberUserId, setMemberUserId] = useState("");
  const router = useRouter();
  const qc = useQueryClient();

  const invalidate = () =>
    qc.invalidateQueries({
      queryKey: queryKeys.teams(orgId, challengeId),
    });

  const mut = useLeaveTeamMutation({
    onSuccess: async () => {
      await invalidate();
      toast.success("Left team");
      setOpen(false);
      router.push(`/app/orgs/${orgId}/challenges/${challengeId}/teams`);
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const remove = useRemoveTeamMemberMutation({
    onSuccess: async () => {
      await invalidate();
      setRemoveOpen(false);
      setMemberUserId("");
      toast.success("Member removed");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  return (
    <>
      <Button variant="destructive" onClick={() => setOpen(true)}>
        Leave team
      </Button>
      <Button variant="outline" onClick={() => setRemoveOpen(true)}>
        Remove member…
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Leave this team?"
        description="You may be blocked if the team already has a submission."
        confirmLabel="Leave team"
        variant="destructive"
        loading={mut.isPending}
        onConfirm={() => mut.mutate({ orgId, teamId })}
      />
      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title="Remove team member?"
        description="Lead/admin only. Blocked if the team has a submission or this is the last member."
        confirmLabel="Remove member"
        variant="destructive"
        loading={remove.isPending}
        onConfirm={() => {
          if (!memberUserId) {
            toast.error("User ID required");
            return;
          }
          remove.mutate({ orgId, teamId, userId: memberUserId });
        }}
      />
      {removeOpen ? (
        <div className="mt-2 space-y-1 rounded-lg border p-3">
          <Label htmlFor="removeUserId">User ID to remove</Label>
          <Input
            id="removeUserId"
            className="font-mono text-xs"
            value={memberUserId}
            onChange={(e) => setMemberUserId(e.target.value)}
          />
        </div>
      ) : null}
    </>
  );
}
