"use client";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { Surface } from "@/components/design-system/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { broadcastSession } from "@/lib/auth/session-events";
import { clearPrivateQueries, queryKeys } from "@/lib/backend/query-keys";
import { mapGraphqlError } from "@/lib/backend/errors";
import { formatAbsolute, formatRelative } from "@/lib/dates/format";
import {
  useLogoutAllMutation,
  useMySessionsQuery,
  useRevokeSessionMutation,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

/**
 * Devices and sessions (§18.6).
 *
 * This component previously rendered the sentence "The backend does not expose an
 * individual-device list" to end users. That was false: `mySessions` and `revokeSession` were
 * in the schema and deployed the whole time — only this UI was missing.
 *
 * What is shown is deliberately coarse. `reference` is a digest, never the session token, and
 * `clientLabel` / `networkLabel` are derived server-side so the raw user agent and IP never
 * reach the browser. That is enough to answer "is one of these not me" without turning the
 * page into a log of the user's own movements.
 */
export function SessionManagement() {
  const [logoutAllOpen, setLogoutAllOpen] = useState(false);
  const [pendingRevoke, setPendingRevoke] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const router = useRouter();

  const sessions = useMySessionsQuery({}, { queryKey: queryKeys.mySessions() });

  const revoke = useRevokeSessionMutation({
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.mySessions() });
      toast.success("That device was signed out");
    },
    onError: (error: unknown) => toast.error(mapGraphqlError(error)),
    onSettled: () => setPendingRevoke(null),
  });

  const logoutAll = useLogoutAllMutation({
    onSuccess: async () => {
      // Other tabs go too. A security action must not leave one window still holding a
      // usable view of the account.
      broadcastSession({ type: "security-change" });
      await queryClient.cancelQueries();
      clearPrivateQueries(queryClient);
      router.replace("/login");
      router.refresh();
    },
    onError: (error: unknown) => toast.error(mapGraphqlError(error)),
  });

  const items = sessions.data?.mySessions ?? [];
  const revokingCurrent =
    pendingRevoke !== null &&
    items.find((s) => s.reference === pendingRevoke)?.current === true;

  return (
    <Surface className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-heading text-section-title">Devices and sessions</h2>
        <p className="text-supporting text-muted-foreground">
          Everywhere you are currently signed in. Sign out anything you do not recognise.
        </p>
      </div>

      {sessions.isLoading ? (
        <ListSkeleton rows={3} />
      ) : sessions.isError ? (
        <ErrorState
          message={mapGraphqlError(sessions.error)}
          onRetry={() => void sessions.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No active sessions"
          description="Nothing is currently signed in to your account."
        />
      ) : (
        <ul className="divide-y rounded-lg border">
          {items.map((session) => (
            <li
              key={session.reference}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-(--space-row-pad-y)"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-card-title font-medium">{session.clientLabel}</span>
                  {session.current && (
                    <Badge
                      variant="outline"
                      className="border-transparent bg-status-success-surface text-status-success-foreground"
                    >
                      This device
                    </Badge>
                  )}
                </div>
                <p className="text-caption text-muted-foreground">
                  {session.networkLabel} · last active{" "}
                  <time
                    dateTime={session.lastSeenAt}
                    title={formatAbsolute(session.lastSeenAt)}
                  >
                    {formatRelative(session.lastSeenAt)}
                  </time>
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPendingRevoke(session.reference)}
                disabled={revoke.isPending}
              >
                {session.current ? "Sign out here" : "Sign out"}
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <p className="text-supporting text-muted-foreground">
          Signing out everywhere ends every session, including this one.
        </p>
        <Button variant="destructive" onClick={() => setLogoutAllOpen(true)}>
          Sign out all devices
        </Button>
      </div>

      <ConfirmDialog
        open={pendingRevoke !== null}
        onOpenChange={(open) => !open && setPendingRevoke(null)}
        title={revokingCurrent ? "Sign out this device?" : "Sign out that device?"}
        description={
          revokingCurrent
            ? "You will be signed out here immediately and will need to sign in again."
            : "That device is signed out immediately. Whoever is using it will need your password to sign back in."
        }
        confirmLabel="Sign out"
        variant="destructive"
        loading={revoke.isPending}
        onConfirm={async () => {
          if (!pendingRevoke) return;
          const wasCurrent = revokingCurrent;
          await revoke.mutateAsync({ reference: pendingRevoke });
          // Revoking the session you are using *is* a sign-out. Treat it as one rather than
          // leaving the page apparently working against a session that no longer exists.
          if (wasCurrent) {
            broadcastSession({ type: "logout" });
            clearPrivateQueries(queryClient);
            router.replace("/login");
          }
        }}
      />

      <ConfirmDialog
        open={logoutAllOpen}
        onOpenChange={setLogoutAllOpen}
        title="Sign out every device?"
        description="Every active session is revoked, including this one. You will need to sign in again here and everywhere else."
        confirmLabel="Sign out all devices"
        variant="destructive"
        loading={logoutAll.isPending}
        onConfirm={() => logoutAll.mutateAsync({})}
      />
    </Surface>
  );
}
