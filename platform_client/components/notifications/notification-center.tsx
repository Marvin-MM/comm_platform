"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { queryKeys } from "@/lib/backend/query-keys";
import { mapGraphqlError } from "@/lib/backend/errors";
import { formatRelative } from "@/lib/dates/format";
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useMyNotificationsQuery,
  useUnreadNotificationCountQuery,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

/**
 * The header notification indicator and feed (§16, §19).
 *
 * The badge and the feed are separate queries on purpose. The badge is read on every
 * authenticated page; tying it to the paginated feed would fetch a page of rows to render a
 * number, and would refetch it every time the list scrolled.
 *
 * The feed is only fetched when the popover opens (`enabled`), so the cost is paid by people
 * who actually look. The count polls slowly — a notification is not real-time-critical, and
 * an aggressive interval on every page in the product is a lot of requests to save a few
 * seconds of latency on a badge.
 */
export function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  const unread = useUnreadNotificationCountQuery(
    {},
    {
      queryKey: queryKeys.unreadNotificationCount(),
      refetchInterval: 60_000,
      // Catches anything that arrived while the tab was in the background, without a timer
      // running the whole time it was hidden.
      refetchOnWindowFocus: true,
      staleTime: 30_000,
    },
  );

  const feed = useMyNotificationsQuery(
    { first: 15 },
    {
      queryKey: queryKeys.notifications({ after: null }),
      enabled: open,
    },
  );

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    ]);
  };

  const markRead = useMarkNotificationReadMutation({
    // The server returns the authoritative count, so the badge is never decremented locally
    // and left to drift between tabs.
    onSuccess: () => void invalidate(),
    onError: (error: unknown) => toastError(error),
  });

  const markAllRead = useMarkAllNotificationsReadMutation({
    onSuccess: () => void invalidate(),
    onError: (error: unknown) => toastError(error),
  });

  const count = unread.data?.unreadNotificationCount ?? 0;
  const items = feed.data?.myNotifications.edges.map((edge) => edge.node) ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          // The count is in the accessible name rather than only in a visual badge, so it is
          // announced rather than being a decoration a screen reader skips.
          aria-label={
            count > 0
              ? `Notifications, ${count} unread`
              : "Notifications, none unread"
          }
        >
          <Bell className="size-5" aria-hidden="true" />
          {count > 0 && (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-status-danger-foreground px-1 text-[10px] font-medium leading-4 text-background"
            >
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        // Constrained rather than fluid: on a narrow viewport a full-width popover covers the
        // page it is describing.
        className="w-[min(24rem,calc(100vw-2rem))] p-0"
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="font-heading text-card-title">Notifications</h2>
          {count > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 text-caption"
              disabled={markAllRead.isPending}
              onClick={() => markAllRead.mutate({})}
            >
              <CheckCheck className="size-3.5" aria-hidden="true" />
              Mark all read
            </Button>
          )}
        </div>

        <div className="max-h-[min(28rem,60vh)] overflow-y-auto">
          {feed.isLoading ? (
            <div className="p-4">
              <ListSkeleton rows={4} />
            </div>
          ) : feed.isError ? (
            <div className="p-4">
              <ErrorState
                message={mapGraphqlError(feed.error)}
                onRetry={() => void feed.refetch()}
              />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              title="Nothing yet"
              description="Decisions, invitations and announcements will appear here."
              className="border-0 bg-transparent py-10"
            />
          ) : (
            <ul className="divide-y">
              {items.map((item) => {
                const body = (
                  <>
                    <div className="flex items-start gap-2">
                      {!item.readAt && (
                        <span
                          aria-hidden="true"
                          className="mt-1.5 size-2 shrink-0 rounded-full bg-status-info-foreground"
                        />
                      )}
                      <div className={cn("min-w-0", item.readAt && "pl-4")}>
                        <p
                          className={cn(
                            "text-supporting",
                            item.readAt
                              ? "text-muted-foreground"
                              : "font-medium text-foreground",
                          )}
                        >
                          {item.title}
                        </p>
                        {item.body && (
                          <p className="mt-0.5 line-clamp-2 text-caption text-muted-foreground">
                            {item.body}
                          </p>
                        )}
                        <p className="mt-1 text-caption text-muted-foreground">
                          {formatRelative(item.createdAt)}
                          {!item.readAt && (
                            <span className="sr-only"> · unread</span>
                          )}
                        </p>
                      </div>
                    </div>
                  </>
                );

                const onActivate = () => {
                  if (!item.readAt) markRead.mutate({ notificationId: item.id });
                  setOpen(false);
                };

                // A notification with a destination is a link, so it keeps middle-click,
                // open-in-new-tab and the correct role. One without is a button.
                return (
                  <li key={item.id}>
                    {item.linkPath ? (
                      <Link
                        href={item.linkPath}
                        onClick={onActivate}
                        className="block px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
                      >
                        {body}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={onActivate}
                        className="block w-full px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
                      >
                        {body}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t px-4 py-2">
            <Link
              href="/app/notifications"
              onClick={() => setOpen(false)}
              className="text-caption text-muted-foreground underline-offset-4 hover:underline"
            >
              See all notifications
            </Link>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function toastError(error: unknown): void {
  // Imported lazily so this module stays usable in a server-rendered tree during tests.
  void import("sonner").then(({ toast }) => toast.error(mapGraphqlError(error)));
}
