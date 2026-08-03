"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useActivateOrganizationMutation,
  usePendingOrganizationsQuery,
  useRejectOrganizationMutation,
  useSuspendOrganizationMutation,
  useCloseOrganizationMutation,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

type ActionType = "activate" | "reject" | "suspend" | "close";

type Action = {
  type: ActionType;
  orgId: string;
  name: string;
};

/**
 * What each decision actually does, in the platform's own words (§28.1, §28.2, §29.2).
 *
 * A confirmation exists so someone can decline once they understand the consequence — which
 * requires stating it. "Activate/reject/suspend this organization?" with a generic "this is
 * audited" line asks for a click without giving anything to weigh, and suspension and closure
 * are very different decisions that read identically that way.
 */
const CONSEQUENCES: Record<
  ActionType,
  { title: (name: string) => string; body: string[]; reasonRequired: boolean; destructive: boolean }
> = {
  activate: {
    title: (name) => `Activate “${name}”?`,
    body: [
      "The workspace opens: members can be invited, challenges created and published.",
      "It becomes discoverable in the public organization directory if its visibility is public.",
    ],
    reasonRequired: false,
    destructive: false,
  },
  reject: {
    title: (name) => `Reject “${name}”?`,
    body: [
      "The application is declined and the workspace never opens.",
      "The applicant is notified. Your reason is recorded in the audit log.",
    ],
    reasonRequired: true,
    destructive: true,
  },
  suspend: {
    title: (name) => `Suspend “${name}”?`,
    body: [
      "The workspace becomes read-only: no new challenges, registrations, teams or submissions.",
      "Published challenges stay publicly visible and published results stay published.",
      "Members keep their access and can still read everything they could read before.",
      "In-flight judging pauses — scorecards cannot be submitted or finalized.",
      "This is reversible. Reinstating restores every capability listed here.",
    ],
    reasonRequired: true,
    destructive: true,
  },
  close: {
    title: (name) => `Close “${name}” permanently?`,
    body: [
      "This is terminal. There is no transition out of a closed workspace.",
      "Every membership and unredeemed invitation is revoked.",
      "The organization leaves the public catalogue.",
      "Published results and audit history are preserved.",
      "Suspend instead if you might need to reinstate it.",
    ],
    reasonRequired: true,
    destructive: true,
  },
};

export function SuperadminOrgs() {
  const qc = useQueryClient();
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");

  const pending = usePendingOrganizationsQuery(
    { first: 50 },
    { queryKey: queryKeys.pendingOrganizations() },
  );

  const invalidate = async () => {
    await qc.invalidateQueries({
      queryKey: queryKeys.pendingOrganizations(),
    });
  };

  const activate = useActivateOrganizationMutation({
    onSuccess: async () => {
      await invalidate();
      setAction(null);
      setReason("");
      toast.success("Organization activated");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });
  const reject = useRejectOrganizationMutation({
    onSuccess: async () => {
      await invalidate();
      setAction(null);
      setReason("");
      toast.success("Organization rejected");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });
  const suspend = useSuspendOrganizationMutation({
    onSuccess: async () => {
      await invalidate();
      setAction(null);
      setReason("");
      toast.success("Organization suspended");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });
  const close = useCloseOrganizationMutation({
    onSuccess: async () => {
      await invalidate();
      setAction(null);
      setReason("");
      toast.success("Organization closed permanently");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  if (pending.isLoading) return <ListSkeleton />;
  if (pending.isError) {
    return <ErrorState message={mapGraphqlError(pending.error)} />;
  }

  const rows =
    pending.data?.pendingOrganizations.edges.map((e) => e.node) ?? [];

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No pending applications"
        description="New organization registrations appear here for review."
      />
    );
  }

  return (
    <>
      <ul className="space-y-3">
        {rows.map((org) => (
          <li
            key={org.id}
            className="flex flex-col gap-3 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold">{org.name}</p>
                <StatusBadge status={org.status} kind="org" />
              </div>
              <p className="text-sm text-muted-foreground">/{org.slug}</p>
              {org.description ? (
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                  {org.description}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() =>
                  setAction({ type: "activate", orgId: org.id, name: org.name })
                }
              >
                Activate
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setAction({ type: "reject", orgId: org.id, name: org.name })
                }
              >
                Reject
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() =>
                  setAction({ type: "suspend", orgId: org.id, name: org.name })
                }
              >
                Suspend
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() =>
                  setAction({ type: "close", orgId: org.id, name: org.name })
                }
              >
                Close
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 space-y-2">
        <Label htmlFor="reason">
          Reason{" "}
          <span className="text-muted-foreground">
            (required for reject, suspend and close)
          </span>
        </Label>
        <Input
          id="reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Visible reason for the decision"
        />
      </div>

      <ConfirmDialog
        open={action !== null}
        onOpenChange={(o) => !o && setAction(null)}
        title={action ? CONSEQUENCES[action.type].title(action.name) : "Confirm"}
        description={
          action ? (
            <ul className="list-disc space-y-1 pl-4">
              {CONSEQUENCES[action.type].body.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            ""
          )
        }
        confirmLabel={action ? CONSEQUENCES[action.type].title(action.name).split(" ")[0] : "Confirm"}
        variant={action && CONSEQUENCES[action.type].destructive ? "destructive" : "default"}
        loading={
          activate.isPending || reject.isPending || suspend.isPending || close.isPending
        }
        // A reason is not optional where the decision affects someone else and is recorded
        // against them; the button stays disabled rather than failing server-side.
        confirmDisabled={
          action ? CONSEQUENCES[action.type].reasonRequired && !reason.trim() : true
        }
        onConfirm={() => {
          if (!action) return;
          const payload = { orgId: action.orgId, reason: reason.trim() || undefined };
          if (action.type === "activate") activate.mutate(payload);
          if (action.type === "reject") reject.mutate(payload);
          if (action.type === "suspend") suspend.mutate(payload);
          // `closeOrganization` requires a non-null reason in the schema.
          if (action.type === "close")
            close.mutate({ orgId: action.orgId, reason: reason.trim() });
        }}
      />
    </>
  );
}
