"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Surface } from "@/components/design-system/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mapGraphqlErrorDetailed } from "@/lib/backend/errors";
import { formatAbsolute, formatRelative } from "@/lib/dates/format";
import {
  useCancelAccountDeletionMutation,
  useRequestAccountDeletionMutation,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";

type DeletionStatus = {
  pending: boolean;
  requestedAt?: string | null;
  scheduledFor?: string | null;
} | null;

/**
 * Account deletion (§20.3, §28).
 *
 * Two things this has to be honest about, because both surprise people:
 *
 *  - There is a **grace window**. The account is not gone on click; it is scheduled, and the
 *    exact date is shown so "you can still cancel" is a fact rather than a reassurance.
 *  - Deletion is **pseudonymisation**, not erasure of everything the person touched. Audit
 *    entries, submission revisions and published results survive with the identity scrubbed,
 *    because a published result that silently loses an entry is a different kind of harm.
 *    Saying so up front is better than a support ticket later.
 */
export function AccountDeletion({
  status,
  hasPassword,
}: {
  status: DeletionStatus;
  hasPassword: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [requestOpen, setRequestOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [password, setPassword] = useState("");

  const request = useRequestAccountDeletionMutation({
    onSuccess: async () => {
      setRequestOpen(false);
      setReason("");
      setPassword("");
      toast.success("Deletion scheduled. You can cancel until the date shown.");
      await queryClient.invalidateQueries();
      router.refresh();
    },
    onError: (error: unknown) => toast.error(mapGraphqlErrorDetailed(error).message),
  });

  const cancel = useCancelAccountDeletionMutation({
    onSuccess: async () => {
      setCancelOpen(false);
      toast.success("Deletion cancelled. Your account stays active.");
      await queryClient.invalidateQueries();
      router.refresh();
    },
    onError: (error: unknown) => toast.error(mapGraphqlErrorDetailed(error).message),
  });

  if (status?.pending) {
    return (
      <Surface tone="warning" className="space-y-3">
        <h2 className="font-heading text-section-title text-status-warning-foreground">
          Deletion scheduled
        </h2>
        <p className="text-supporting text-status-warning-foreground">
          {status.scheduledFor ? (
            <>
              Your account is scheduled for deletion on{" "}
              <strong>{formatAbsolute(status.scheduledFor)}</strong> (
              {formatRelative(status.scheduledFor)}). You can cancel any time before then.
            </>
          ) : (
            <>Your account is scheduled for deletion. You can still cancel.</>
          )}
        </p>
        <Button variant="outline" onClick={() => setCancelOpen(true)}>
          Cancel deletion
        </Button>

        <ConfirmDialog
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          title="Keep your account?"
          description="Deletion is cancelled and your account stays active. Nothing was removed."
          confirmLabel="Keep my account"
          loading={cancel.isPending}
          onConfirm={() => cancel.mutateAsync({})}
        />
      </Surface>
    );
  }

  return (
    <Surface className="space-y-4 border-status-danger-border">
      <div className="space-y-1">
        <h2 className="font-heading text-section-title">Delete account</h2>
        <p className="text-supporting text-muted-foreground">
          Schedules your account for deletion after a grace period. You can cancel until then.
        </p>
      </div>

      <ul className="space-y-1.5 text-supporting text-muted-foreground">
        <li>· Your profile, email address and sign-in methods are permanently scrubbed.</li>
        <li>· You are removed from every organization and team you belong to.</li>
        <li>
          · Audit records, submission revisions and published results are kept with your
          identity removed — a published result cannot lose an entry after the fact.
        </li>
        <li>· If you solely own an active organization, transfer or close it first.</li>
      </ul>

      <div>
        <Button variant="destructive" onClick={() => setRequestOpen(true)}>
          Delete my account
        </Button>
      </div>

      <ConfirmDialog
        open={requestOpen}
        onOpenChange={(open) => {
          setRequestOpen(open);
          if (!open) {
            setReason("");
            setPassword("");
          }
        }}
        title="Schedule your account for deletion?"
        description="Your account is scheduled rather than deleted immediately, so you can change your mind. Audit history and published results are kept with your identity removed."
        confirmLabel="Schedule deletion"
        variant="destructive"
        loading={request.isPending}
        confirmDisabled={hasPassword && password.length === 0}
        onConfirm={() =>
          request.mutateAsync({
            reason: reason.trim() || null,
            currentPassword: hasPassword ? password : null,
          })
        }
      >
        <div className="space-y-3 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="deletion-reason">Reason (optional)</Label>
            <Textarea
              id="deletion-reason"
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Helps us understand why people leave."
            />
          </div>
          {hasPassword && (
            <div className="space-y-1.5">
              <Label htmlFor="deletion-password">Confirm your password</Label>
              <Input
                id="deletion-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
          )}
        </div>
      </ConfirmDialog>
    </Surface>
  );
}
