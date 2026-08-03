"use client";

import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Surface, FieldStack } from "@/components/design-system/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mapGraphqlErrorDetailed } from "@/lib/backend/errors";
import {
  useAdminRevokeUserSessionsMutation,
  usePseudonymizeUserMutation,
} from "@/lib/graphql/generated/hooks";

/**
 * Platform-staff actions on a user account (§28).
 *
 * `adminRevokeUserSessions` and `pseudonymizeUser` were in the schema and had no UI, which
 * meant a §20.3 erasure request could not be serviced for anyone unable to do it themselves,
 * and a compromised account could not be signed out by support.
 *
 * Both take a **required reason** and are confirmed against a typed identifier rather than a
 * single click. §28.1 is explicit that an important platform action should not hang off a tiny
 * confirmation dialog — and pseudonymisation in particular is irreversible.
 */
export function PlatformUserActions() {
  const [userId, setUserId] = useState("");
  const [reason, setReason] = useState("");
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [pseudonymizeOpen, setPseudonymizeOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");

  const revoke = useAdminRevokeUserSessionsMutation({
    onSuccess: () => {
      setRevokeOpen(false);
      setReason("");
      toast.success("Every session for that user was revoked");
    },
    onError: (error: unknown) => toast.error(mapGraphqlErrorDetailed(error).message),
  });

  const pseudonymize = usePseudonymizeUserMutation({
    onSuccess: () => {
      setPseudonymizeOpen(false);
      setReason("");
      setConfirmation("");
      setUserId("");
      toast.success("Account pseudonymised. Audit history and results were preserved.");
    },
    onError: (error: unknown) => toast.error(mapGraphqlErrorDetailed(error).message),
  });

  const ready = userId.trim().length > 0 && reason.trim().length > 0;

  return (
    <Surface className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-heading text-section-title">User account actions</h2>
        <p className="text-supporting text-muted-foreground">
          Both actions are recorded in the platform audit log with the reason you give.
        </p>
      </div>

      <FieldStack>
        <div className="space-y-1.5">
          <Label htmlFor="platform-user-id">User ID</Label>
          <Input
            id="platform-user-id"
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
            placeholder="00000000-0000-4000-8000-000000000000"
            // The identifier is deliberately not searchable by email here: a support tool that
            // resolves arbitrary email addresses to accounts is an enumeration oracle.
            autoComplete="off"
            spellCheck={false}
          />
          <p className="text-caption text-muted-foreground">
            Taken from a support ticket or the audit log. Not searchable by email.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="platform-reason">
            Reason <span className="text-muted-foreground">(required)</span>
          </Label>
          <Input
            id="platform-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Ticket reference and what prompted this"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!ready}
            onClick={() => setRevokeOpen(true)}
          >
            Revoke all sessions
          </Button>
          <Button
            variant="destructive"
            disabled={!ready}
            onClick={() => setPseudonymizeOpen(true)}
          >
            Pseudonymise account
          </Button>
        </div>
      </FieldStack>

      <ConfirmDialog
        open={revokeOpen}
        onOpenChange={setRevokeOpen}
        title="Sign this user out everywhere?"
        description={
          <>
            <p>
              Every active session is revoked immediately. They will need to sign in again on
              every device.
            </p>
            <p>
              Their account, data and access are otherwise untouched — this is reversible by
              them simply signing back in.
            </p>
          </>
        }
        confirmLabel="Revoke sessions"
        loading={revoke.isPending}
        onConfirm={() =>
          revoke.mutateAsync({ userId: userId.trim(), reason: reason.trim() })
        }
      />

      <ConfirmDialog
        open={pseudonymizeOpen}
        onOpenChange={(open) => {
          setPseudonymizeOpen(open);
          if (!open) setConfirmation("");
        }}
        title="Pseudonymise this account?"
        description={
          <>
            <p className="font-medium text-foreground">This cannot be undone.</p>
            <p>
              Profile fields, email address and sign-in methods are permanently scrubbed, and
              every session and OAuth identity is removed.
            </p>
            <p>
              Audit entries, security events, submission revisions and published result
              snapshots are <strong>kept</strong>, with the identity replaced by a pseudonym.
              A published result cannot lose an entry after the fact.
            </p>
            <p>
              It is refused if the user is the sole owner of a live organization — transfer or
              close it first.
            </p>
          </>
        }
        confirmLabel="Pseudonymise account"
        variant="destructive"
        loading={pseudonymize.isPending}
        // Typing the identifier back is the friction this action deserves. A destructive,
        // irreversible platform action should not be one misplaced click away (§28.1).
        confirmDisabled={confirmation.trim() !== userId.trim()}
        onConfirm={() =>
          pseudonymize.mutateAsync({ userId: userId.trim(), reason: reason.trim() })
        }
      >
        <div className="space-y-1.5 pt-2">
          <Label htmlFor="pseudonymize-confirm">
            Type the user ID again to confirm
          </Label>
          <Input
            id="pseudonymize-confirm"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
      </ConfirmDialog>
    </Surface>
  );
}
