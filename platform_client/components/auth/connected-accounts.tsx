"use client";

import { useState } from "react";
import { toast } from "sonner";
// lucide-react no longer ships brand marks. Neutral glyphs keep the row scannable without
// pulling in a separate icon dependency for two logos.
import { KeyRound, Globe } from "lucide-react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { Surface } from "@/components/design-system/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { queryKeys } from "@/lib/backend/query-keys";
import { mapGraphqlErrorDetailed } from "@/lib/backend/errors";
import { formatAbsolute } from "@/lib/dates/format";
import {
  useLinkOAuthProviderMutation,
  useMyLoginMethodsQuery,
  useUnlinkOAuthProviderMutation,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";

const PROVIDERS = [
  { id: "GOOGLE" as const, label: "Google", Icon: Globe },
  { id: "GITHUB" as const, label: "GitHub", Icon: KeyRound },
];

/**
 * Connected sign-in providers (§9.2, §18.6).
 *
 * The interesting rule is the one that stops people locking themselves out: unlinking is
 * refused when it would remove the last usable sign-in method. `canUnlinkProvider` reports
 * that *before* the attempt, so the control is disabled with a reason rather than the user
 * discovering `LAST_LOGIN_METHOD` after clicking. The server still enforces it — this is UX,
 * not the boundary.
 */
export function ConnectedAccounts() {
  const queryClient = useQueryClient();
  const [pendingUnlink, setPendingUnlink] = useState<"GOOGLE" | "GITHUB" | null>(null);
  const [password, setPassword] = useState("");

  const methods = useMyLoginMethodsQuery({}, { queryKey: queryKeys.myLoginMethods() });

  const link = useLinkOAuthProviderMutation({
    onSuccess: (data) => {
      const url = data.linkOAuthProvider?.authorizationUrl;
      if (!url) {
        toast.error("We could not start the linking flow. Try again.");
        return;
      }
      // A full navigation, not a popup: the provider decides its own framing rules, and a
      // blocked popup is a dead end the user cannot diagnose.
      window.location.assign(url);
    },
    onError: (error: unknown) => toast.error(mapGraphqlErrorDetailed(error).message),
  });

  const unlink = useUnlinkOAuthProviderMutation({
    onSuccess: async () => {
      setPendingUnlink(null);
      setPassword("");
      await queryClient.invalidateQueries({ queryKey: queryKeys.myLoginMethods() });
      toast.success("Provider disconnected");
    },
    onError: (error: unknown) => toast.error(mapGraphqlErrorDetailed(error).message),
  });

  if (methods.isLoading) {
    return (
      <Surface className="space-y-4">
        <h2 className="font-heading text-section-title">Connected accounts</h2>
        <ListSkeleton rows={2} />
      </Surface>
    );
  }

  if (methods.isError) {
    return (
      <Surface className="space-y-4">
        <h2 className="font-heading text-section-title">Connected accounts</h2>
        <ErrorState
          message={mapGraphqlErrorDetailed(methods.error).message}
          onRetry={() => void methods.refetch()}
        />
      </Surface>
    );
  }

  const data = methods.data?.myLoginMethods;
  const linked = new Map(
    (data?.providers ?? []).map((provider) => [provider.provider, provider.linkedAt]),
  );
  const canUnlink = data?.canUnlinkProvider ?? false;
  const hasPassword = data?.hasPassword ?? false;

  return (
    <Surface className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-heading text-section-title">Connected accounts</h2>
        <p className="text-supporting text-muted-foreground">
          Sign in with a provider instead of a password. You can connect more than one.
        </p>
      </div>

      <ul className="divide-y rounded-lg border">
        {PROVIDERS.map(({ id, label, Icon }) => {
          const linkedAt = linked.get(id);
          return (
            <li
              key={id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-(--space-row-pad-y)"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-card-title font-medium">{label}</p>
                  <p className="text-caption text-muted-foreground">
                    {linkedAt
                      ? `Connected ${formatAbsolute(linkedAt, { withTime: false })}`
                      : "Not connected"}
                  </p>
                </div>
              </div>

              {linkedAt ? (
                <div className="flex flex-col items-end gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!canUnlink || unlink.isPending}
                    onClick={() => setPendingUnlink(id)}
                  >
                    Disconnect
                  </Button>
                  {!canUnlink && (
                    <p className="text-caption text-muted-foreground">
                      Your only way to sign in
                    </p>
                  )}
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={link.isPending}
                  onClick={() => link.mutateAsync({ provider: id })}
                >
                  Connect
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      {!hasPassword && (
        <p className="rounded-lg border border-status-info-border bg-status-info-surface px-3 py-2 text-supporting text-status-info-foreground">
          This account has no password. Add one from the Password section if you want a way in
          that does not depend on a provider.
        </p>
      )}

      <ConfirmDialog
        open={pendingUnlink !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingUnlink(null);
            setPassword("");
          }
        }}
        title="Disconnect this provider?"
        description="You will no longer be able to sign in with it. Your other sign-in methods keep working."
        confirmLabel="Disconnect"
        variant="destructive"
        loading={unlink.isPending}
        onConfirm={async () => {
          if (!pendingUnlink) return;
          await unlink.mutateAsync({
            provider: pendingUnlink,
            // Only sent when the account has one to check. Sending an empty string would be
            // a failed password check rather than "no password on this account".
            currentPassword: hasPassword ? password : null,
          });
        }}
      >
        {hasPassword && (
          <div className="space-y-1.5 pt-2">
            <Label htmlFor="unlink-password">Confirm your password</Label>
            <Input
              id="unlink-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <p className="text-caption text-muted-foreground">
              Required because this changes how you sign in.
            </p>
          </div>
        )}
      </ConfirmDialog>
    </Surface>
  );
}
