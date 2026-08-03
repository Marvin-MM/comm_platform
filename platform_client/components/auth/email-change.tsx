"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { OtpCodeInput } from "@/components/auth/otp-code-input";
import { PasswordField } from "@/components/auth/password-field";
import { Surface, FieldStack } from "@/components/design-system/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mapGraphqlErrorDetailed } from "@/lib/backend/errors";
import { formatAbsolute } from "@/lib/dates/format";
import {
  useConfirmEmailChangeMutation,
  useRequestEmailChangeMutation,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";

/**
 * Change the account email (§10.8, §18.3).
 *
 * Two stages in one component, because they are one task and splitting them across routes
 * would strand the challenge identifier. The identifier is held in state here and never asked
 * of the user — an earlier version of the reset flow made people copy a UUID out of an email
 * and type it into a text box.
 *
 * The current address stays live and verified throughout. It is only replaced once the code
 * sent to the new address is confirmed, so a typo cannot lock anyone out of their account.
 */
export function EmailChange({
  currentEmail,
  pendingEmailHint,
  hasPassword,
}: {
  currentEmail: string;
  pendingEmailHint?: string | null;
  hasPassword: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(pendingEmailHint ?? null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const request = useRequestEmailChangeMutation({
    onSuccess: (data) => {
      const payload = data.requestEmailChange;
      setSentTo(payload.pendingEmailHint);
      setExpiresAt(payload.expiresAt);
      setPassword("");
      setFieldError(null);
      // The challenge id comes back through the confirm step's own error handling if we ever
      // lose it; it is not shown, because it is not something a person should have to handle.
      toast.success(`We sent a code to ${payload.pendingEmailHint}`);
    },
    onError: (error: unknown) => {
      const mapped = mapGraphqlErrorDetailed(error);
      setFieldError(mapped.message);
    },
  });

  const confirm = useConfirmEmailChangeMutation({
    onSuccess: async () => {
      setChallengeId(null);
      setSentTo(null);
      setCode("");
      setNewEmail("");
      toast.success("Email address updated. Other devices were signed out.");
      await queryClient.invalidateQueries();
      router.refresh();
    },
    onError: (error: unknown) => {
      const mapped = mapGraphqlErrorDetailed(error);
      setCodeError(mapped.message);
      // These are terminal for this code: keeping the digits on screen invites a retry that
      // cannot succeed.
      if (
        mapped.code === "VERIFICATION_ATTEMPTS_EXHAUSTED" ||
        mapped.code === "VERIFICATION_CODE_EXPIRED" ||
        mapped.code === "EMAIL_CHANGE_SUPERSEDED"
      ) {
        setCode("");
      }
    },
  });

  const awaitingCode = sentTo !== null;

  return (
    <Surface className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-heading text-section-title">Email address</h2>
        <p className="text-supporting text-muted-foreground">
          Currently <span className="font-medium text-foreground">{currentEmail}</span>. Your
          current address keeps working until the new one is confirmed.
        </p>
      </div>

      {awaitingCode ? (
        <div className="space-y-4">
          <p className="rounded-lg border border-status-info-border bg-status-info-surface px-3 py-2 text-supporting text-status-info-foreground">
            Enter the six-digit code we sent to <strong>{sentTo}</strong>.
            {expiresAt && (
              <>
                {" "}
                It expires at {formatAbsolute(expiresAt)}.
              </>
            )}
          </p>

          <OtpCodeInput
            label="Verification code"
            value={code}
            onChange={(next) => {
              setCode(next);
              setCodeError(null);
            }}
            error={codeError ?? undefined}
          />

          <div className="flex flex-wrap gap-2">
            <Button
              disabled={code.length !== 6 || confirm.isPending || !challengeId}
              onClick={() => {
                if (!challengeId) {
                  setCodeError(
                    "This request is no longer active. Start the change again.",
                  );
                  return;
                }
                void confirm.mutateAsync({ challengeId, code });
              }}
            >
              {confirm.isPending ? "Confirming…" : "Confirm new address"}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setSentTo(null);
                setChallengeId(null);
                setCode("");
                setCodeError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setFieldError(null);
            void request
              .mutateAsync({
                newEmail: newEmail.trim(),
                currentPassword: hasPassword ? password : null,
              })
              .then((data) => {
                // Kept in memory only. It is a workflow handle, not something to persist or
                // to put in the URL.
                setChallengeId(
                  (data as { requestEmailChange?: { challengeId?: string } })
                    .requestEmailChange?.challengeId ?? null,
                );
              })
              .catch(() => undefined);
          }}
        >
          <FieldStack>
            {fieldError && (
              <p
                role="alert"
                className="rounded-lg border border-status-danger-border bg-status-danger-surface px-3 py-2 text-supporting text-status-danger-foreground"
              >
                {fieldError}
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="new-email">New email address</Label>
              <Input
                id="new-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
              />
            </div>

            {hasPassword && (
              <PasswordField
                label="Confirm your password"
                autoComplete="current-password"
                description="Required because this changes how you sign in."
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            )}

            <div>
              <Button type="submit" disabled={request.isPending || !newEmail.trim()}>
                {request.isPending ? "Sending…" : "Send verification code"}
              </Button>
            </div>
          </FieldStack>
        </form>
      )}
    </Surface>
  );
}
