"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mapGraphqlError } from "@/lib/backend/errors";
import { queryKeys } from "@/lib/backend/query-keys";
import {
  type RegistrationStatus,
  useChallengeRegistrationsQuery,
  useDecideChallengeRegistrationMutation,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

type PendingDecision = {
  registrationId: string;
  decision: RegistrationStatus;
} | null;

export function RegistrationDecisions({
  orgId,
  challengeId,
}: {
  orgId: string;
  challengeId: string;
}) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<PendingDecision>(null);
  const [reason, setReason] = useState("");
  const query = useChallengeRegistrationsQuery(
    { orgId, challengeId },
    {
      queryKey: queryKeys.challengeRegistrations(orgId, challengeId),
    },
  );
  const decide = useDecideChallengeRegistrationMutation({
    onSuccess: async () => {
      setPending(null);
      setReason("");
      await queryClient.invalidateQueries({
        queryKey: queryKeys.challengeRegistrations(orgId, challengeId),
      });
      toast.success("Registration decision recorded");
    },
    onError: (error: unknown) =>
      toast.error(mapGraphqlError(error)),
  });

  if (query.isError) {
    return (
      <ErrorState
        message={mapGraphqlError(query.error)}
        onRetry={() => query.refetch()}
      />
    );
  }
  const rows = query.data?.challengeRegistrations ?? [];
  if (!query.isLoading && rows.length === 0) {
    return (
      <EmptyState
        title="No registrations"
        description="Challenge registrations are distinct from organization memberships."
      />
    );
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {rows.map((registration) => (
          <li
            key={registration.id}
            className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-mono text-xs">{registration.userId}</p>
              <p className="text-sm text-muted-foreground">
                {registration.status}
                {registration.submittedAt
                  ? ` · submitted ${new Date(registration.submittedAt).toLocaleString()}`
                  : ""}
              </p>
            </div>
            {["SUBMITTED", "UNDER_REVIEW", "WAITLISTED"].includes(
              registration.status,
            ) ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() =>
                    setPending({
                      registrationId: registration.id,
                      decision: "APPROVED",
                    })
                  }
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setPending({
                      registrationId: registration.id,
                      decision: "WAITLISTED",
                    })
                  }
                >
                  Waitlist
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    setPending({
                      registrationId: registration.id,
                      decision: "REJECTED",
                    })
                  }
                >
                  Reject
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {pending ? (
        <div className="rounded-xl border p-4">
          <Label htmlFor="registrationDecisionReason">
            Decision reason
          </Label>
          <Textarea
            id="registrationDecisionReason"
            className="mt-2"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Explain the decision where disclosure policy permits."
          />
        </div>
      ) : null}
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={`Record ${pending?.decision.toLowerCase() ?? ""} decision?`}
        description="This changes challenge participation only. It does not add or remove organization membership."
        confirmLabel="Record decision"
        variant={
          pending?.decision === "REJECTED" ? "destructive" : "default"
        }
        loading={decide.isPending}
        onConfirm={() => {
          if (pending) {
            decide.mutate({
              orgId,
              registrationId: pending.registrationId,
              decision: pending.decision,
              reason: reason.trim() || null,
            });
          }
        }}
      />
    </div>
  );
}
