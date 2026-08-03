import { cn } from "@/lib/utils";

export function LeaderboardLiveIndicator({
  connectionState,
  configured,
  isFetching,
}: {
  connectionState:
    | "connecting"
    | "connected"
    | "reconnecting"
    | "offline"
    | "authorization_expired"
    | "disconnected"
    | "failed";
  configured: boolean;
  isFetching?: boolean;
}) {
  const label = !configured
    ? isFetching
      ? "Fallback polling · updating…"
      : "Fallback polling every 30 seconds"
    : connectionState === "connected"
      ? "Live updates connected"
      : connectionState === "authorization_expired"
        ? "Live authorization expired"
        : connectionState === "offline"
          ? "Offline · updates paused"
          : connectionState === "reconnecting"
            ? "Live updates reconnecting…"
            : connectionState === "connecting"
              ? "Connecting live updates…"
              : connectionState === "failed"
                ? "Live updates failed · polling fallback active"
                : "Live updates disconnected";

  return (
    <div
      className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium"
      role="status"
    >
      <span
        className={cn(
          "size-2 rounded-full",
          connectionState === "connected"
            ? "bg-emerald-500"
            : isFetching || connectionState === "connecting"
              ? "bg-amber-500 motion-safe:animate-pulse"
              : "bg-muted-foreground",
        )}
        aria-hidden
      />
      <span>{label}</span>
    </div>
  );
}
