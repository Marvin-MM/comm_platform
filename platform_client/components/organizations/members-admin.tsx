"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useChangeMemberRoleMutation,
  useOrganizationMembersQuery,
  useRemoveMemberMutation,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

export function MembersAdmin({ orgId }: { orgId: string }) {
  const qc = useQueryClient();
  const [removeUserId, setRemoveUserId] = useState<string | null>(null);

  const members = useOrganizationMembersQuery(
    { orgId, first: 100 },
    { queryKey: queryKeys.organizationMembers(orgId) },
  );

  const changeRole = useChangeMemberRoleMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: queryKeys.organizationMembers(orgId),
      });
      toast.success("Role updated");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const remove = useRemoveMemberMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: queryKeys.organizationMembers(orgId),
      });
      setRemoveUserId(null);
      toast.success("Member removed");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  if (members.isLoading) return <ListSkeleton />;
  if (members.isError) {
    return (
      <ErrorState
        message={mapGraphqlError(members.error)}
        onRetry={() => members.refetch()}
      />
    );
  }

  const rows =
    members.data?.organizationMembers.edges.map((e) => e.node) ?? [];

  if (rows.length === 0) {
    return <EmptyState title="No members" description="Invite people to join." />;
  }

  return (
    <>
      <ul className="divide-y rounded-xl border bg-card">
        {rows.map((m) => (
          <li
            key={m.id}
            className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-mono text-sm">{m.userId}</p>
              <p className="text-xs text-muted-foreground">
                Joined {new Date(m.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={m.role}
                onValueChange={(role) =>
                  changeRole.mutate({
                    orgId,
                    userId: m.userId,
                    role: role as
                      | "OWNER"
                      | "ADMIN"
                      | "STAFF"
                      | "COMMUNITY_MEMBER",
                  })
                }
              >
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="COMMUNITY_MEMBER">
                    COMMUNITY MEMBER
                  </SelectItem>
                  <SelectItem value="STAFF">STAFF</SelectItem>
                  <SelectItem value="ADMIN">ADMIN</SelectItem>
                  <SelectItem value="OWNER">OWNER</SelectItem>
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setRemoveUserId(m.userId)}
              >
                Remove
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={removeUserId !== null}
        onOpenChange={(o) => !o && setRemoveUserId(null)}
        title="Remove member?"
        description="They will lose access to private challenges and org resources. Last owner cannot be removed."
        confirmLabel="Remove member"
        variant="destructive"
        loading={remove.isPending}
        onConfirm={() => {
          if (removeUserId) {
            remove.mutate({ orgId, userId: removeUserId });
          }
        }}
      />
    </>
  );
}
