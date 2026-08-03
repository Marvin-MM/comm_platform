"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { mapGraphqlError } from "@/lib/backend/errors";
import { useLeaveOrganizationMutation } from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { organizationScope } from "@/lib/backend/query-keys";

export function LeaveOrganization({ orgId }: { orgId: string }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();
  const leave = useLeaveOrganizationMutation({
    onSuccess: async () => {
      // From the factory rather than an inline literal: a hand-built key that drifts from
      // the one the queries registered under silently stops matching anything.
      await queryClient.cancelQueries({ queryKey: organizationScope(orgId) });
      queryClient.removeQueries({ queryKey: organizationScope(orgId) });
      setOpen(false);
      toast.success("You left the organization");
      router.replace("/app/orgs");
      router.refresh();
    },
    onError: (error: unknown) =>
      toast.error(mapGraphqlError(error)),
  });

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Leave organization
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Leave this organization?"
        description="You will lose access to its private workspace. Challenge participation is a separate state and is not represented as organization membership. The sole owner cannot leave until ownership is transferred."
        confirmLabel="Leave organization"
        variant="destructive"
        loading={leave.isPending}
        onConfirm={() => leave.mutate({ orgId })}
      />
    </>
  );
}
