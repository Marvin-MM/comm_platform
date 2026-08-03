"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { Surface } from "@/components/design-system/layout";
import { Button } from "@/components/ui/button";
import { queryKeys } from "@/lib/backend/query-keys";
import { mapGraphqlError } from "@/lib/backend/errors";
import { formatAbsolute, formatRelative } from "@/lib/dates/format";
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useMyNotificationsQuery,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

/**
 * The full notification history, with a paged cursor (§16).
 *
 * `after` is component state rather than a URL parameter. A cursor is an opaque server handle:
 * putting it in the URL makes a shareable link that resolves to a page of someone else's
 * private feed position, and it survives a reload as a stale offset into a list that has since
 * grown.
 */
export function NotificationFeed() {
  const queryClient = useQueryClient();
  const [after, setAfter] = useState<string | null>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const feed = useMyNotificationsQuery(
    { after, first: 25, unreadOnly },
    { queryKey: queryKeys.notifications({ after, unreadOnly }) },
  );

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["notifications"] });

  const markRead = useMarkNotificationReadMutation({
    onSuccess: () => void invalidate(),
    onError: (error: unknown) => toast.error(mapGraphqlError(error)),
  });

  const markAllRead = useMarkAllNotificationsReadMutation({
    onSuccess: async (data) => {
      await invalidate();
      const marked = data.markAllNotificationsRead;
      toast.success(
        marked > 0
          ? `Marked ${marked} notification${marked === 1 ? "" : "s"} as read`
          : "Nothing was unread",
      );
    },
    onError: (error: unknown) => toast.error(mapGraphqlError(error)),
  });

  if (feed.isLoading) return <ListSkeleton rows={8} />;
  if (feed.isError) {
    return (
      <ErrorState
        message={mapGraphqlError(feed.error)}
        onRetry={() => void feed.refetch()}
      />
    );
  }

  const connection = feed.data?.myNotifications;
  const items = connection?.edges.map((edge) => edge.node) ?? [];
  const unreadCount = connection?.unreadCount ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex gap-1 rounded-lg border p-1"
          role="group"
          aria-label="Filter notifications"
        >
          <FilterButton
            active={!unreadOnly}
            onClick={() => {
              setUnreadOnly(false);
              setAfter(null);
            }}
          >
            All
          </FilterButton>
          <FilterButton
            active={unreadOnly}
            onClick={() => {
              setUnreadOnly(true);
              // Reset the cursor: a cursor from the unfiltered list points somewhere
              // meaningless in the filtered one.
              setAfter(null);
            }}
          >
            Unread{unreadCount > 0 ? ` (${unreadCount})` : ""}
          </FilterButton>
        </div>

        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            disabled={markAllRead.isPending}
            onClick={() => markAllRead.mutate({})}
          >
            Mark all read
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title={unreadOnly ? "Nothing unread" : "No notifications yet"}
          description={
            unreadOnly
              ? "You are all caught up."
              : "Decisions, invitations and announcements will appear here."
          }
        />
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id}>
              <Surface
                elevation={0}
                className={cn(
                  "flex flex-wrap items-start justify-between gap-3",
                  !item.readAt && "border-status-info-border bg-status-info-surface/40",
                )}
              >
                <div className="min-w-0 space-y-1">
                  <p
                    className={cn(
                      "text-card-title",
                      item.readAt ? "text-muted-foreground" : "font-medium",
                    )}
                  >
                    {item.linkPath ? (
                      <Link
                        href={item.linkPath}
                        onClick={() =>
                          !item.readAt && markRead.mutate({ notificationId: item.id })
                        }
                        className="underline-offset-4 hover:underline"
                      >
                        {item.title}
                      </Link>
                    ) : (
                      item.title
                    )}
                  </p>
                  {item.body && (
                    <p className="text-supporting text-muted-foreground">{item.body}</p>
                  )}
                  <p className="text-caption text-muted-foreground">
                    <time dateTime={item.createdAt} title={formatAbsolute(item.createdAt)}>
                      {formatRelative(item.createdAt)}
                    </time>
                    {!item.readAt && <span className="sr-only"> · unread</span>}
                  </p>
                </div>

                {!item.readAt && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={markRead.isPending}
                    onClick={() => markRead.mutate({ notificationId: item.id })}
                  >
                    Mark read
                  </Button>
                )}
              </Surface>
            </li>
          ))}
        </ul>
      )}

      {connection?.pageInfo.hasNextPage && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => setAfter(connection.pageInfo.endCursor ?? null)}
          >
            Load older
          </Button>
        </div>
      )}

      {after !== null && (
        <div className="flex justify-center">
          <Button variant="ghost" size="sm" onClick={() => setAfter(null)}>
            Back to newest
          </Button>
        </div>
      )}
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      // `aria-pressed` rather than styling alone: the selected state has to be announced,
      // not only shown.
      aria-pressed={active}
      className={cn(
        "rounded-md px-3 py-1.5 text-supporting transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        active
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}
