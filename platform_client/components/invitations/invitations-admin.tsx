"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useCreateInvitationCodeMutation,
  useInvitationCodesQuery,
  usePendingDirectInvitationsQuery,
  useRevokeDirectInvitationMutation,
  useRevokeInvitationCodeMutation,
  useSendDirectInvitationMutation,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

export function InvitationsAdmin({ orgId }: { orgId: string }) {
  const qc = useQueryClient();
  const [maxUses, setMaxUses] = useState(10);
  const [role, setRole] = useState<
    "COMMUNITY_MEMBER" | "STAFF" | "ADMIN" | "OWNER"
  >("COMMUNITY_MEMBER");
  const [email, setEmail] = useState("");
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  const codes = useInvitationCodesQuery(
    { orgId, first: 50 },
    { queryKey: queryKeys.invitationCodes(orgId) },
  );
  const directs = usePendingDirectInvitationsQuery(
    { orgId, first: 50 },
    { queryKey: queryKeys.pendingDirectInvitations(orgId) },
  );

  const createCode = useCreateInvitationCodeMutation({
    onSuccess: async (data) => {
      setCreatedCode(data.createInvitationCode.code);
      await qc.invalidateQueries({
        queryKey: queryKeys.invitationCodes(orgId),
      });
      toast.success("Invite code created");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const revokeCode = useRevokeInvitationCodeMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: queryKeys.invitationCodes(orgId),
      });
      toast.success("Code revoked");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const sendDirect = useSendDirectInvitationMutation({
    onSuccess: async () => {
      setEmail("");
      await qc.invalidateQueries({
        queryKey: queryKeys.pendingDirectInvitations(orgId),
      });
      toast.success("Invitation sent");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  const revokeDirect = useRevokeDirectInvitationMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: queryKeys.pendingDirectInvitations(orgId),
      });
      toast.success("Invitation revoked");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  if (codes.isLoading || directs.isLoading) return <ListSkeleton />;
  if (codes.isError) {
    return <ErrorState message={mapGraphqlError(codes.error)} />;
  }

  const codeRows =
    codes.data?.invitationCodes.edges.map((e) => e.node) ?? [];
  const directRows =
    directs.data?.pendingDirectInvitations.edges.map((e) => e.node) ?? [];

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section className="space-y-4">
        <h3 className="font-semibold">Invite codes</h3>
        <form
          className="space-y-3 rounded-xl border bg-card p-4"
          onSubmit={(e) => {
            e.preventDefault();
            createCode.mutate({ orgId, maxUses, role });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="maxUses">Max uses</Label>
            <Input
              id="maxUses"
              type="number"
              min={1}
              value={maxUses}
              onChange={(e) => setMaxUses(Number(e.target.value))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Role</Label>
            <Select
              value={role}
              onValueChange={(v) => setRole(v as typeof role)}
            >
              <SelectTrigger>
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
          </div>
          <Button type="submit" disabled={createCode.isPending}>
            Create code
          </Button>
          {createdCode ? (
            <p className="break-all rounded-md bg-muted p-2 font-mono text-xs">
              {createdCode}
            </p>
          ) : null}
        </form>

        {codeRows.length === 0 ? (
          <EmptyState title="No codes" description="Create an invite code." />
        ) : (
          <ul className="space-y-2">
            {codeRows.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm"
              >
                <div>
                  <p className="font-mono">{c.codePrefix}…</p>
                  <p className="text-xs text-muted-foreground">
                    {c.usesCount}/{c.maxUses} uses · {c.role}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    revokeCode.mutate({ orgId, codeId: c.id })
                  }
                >
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <h3 className="font-semibold">Direct email invites</h3>
        <form
          className="space-y-3 rounded-xl border bg-card p-4"
          onSubmit={(e) => {
            e.preventDefault();
            sendDirect.mutate({ orgId, email, role });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <Button type="submit" disabled={sendDirect.isPending}>
            Send invitation
          </Button>
        </form>
        {directRows.length === 0 ? (
          <EmptyState
            title="No pending invites"
            description="Send a direct invitation by email."
          />
        ) : (
          <ul className="space-y-2">
            {directRows.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm"
              >
                <div>
                  <p>{d.email}</p>
                  <p className="text-xs text-muted-foreground">{d.role}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    revokeDirect.mutate({ orgId, invitationId: d.id })
                  }
                >
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
