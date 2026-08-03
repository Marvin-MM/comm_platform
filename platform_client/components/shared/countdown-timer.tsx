"use client";

import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

type CountdownTimerProps = {
  target: string | Date | null | undefined;
  label?: string;
  className?: string;
  endedLabel?: string;
};

function partsUntil(target: Date, now: Date) {
  const ms = target.getTime() - now.getTime();
  if (ms <= 0) return null;
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds };
}

export function CountdownTimer({
  target,
  label = "Ends in",
  className,
  endedLabel = "Ended",
}: CountdownTimerProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!target) return null;
  const date = typeof target === "string" ? new Date(target) : target;
  if (Number.isNaN(date.getTime())) return null;

  const parts = partsUntil(date, now);

  if (!parts) {
    return (
      <span className={cn("text-sm font-medium text-muted-foreground", className)}>
        {endedLabel}
      </span>
    );
  }

  const segments = [
    parts.days > 0 ? `${parts.days}d` : null,
    `${String(parts.hours).padStart(2, "0")}h`,
    `${String(parts.minutes).padStart(2, "0")}m`,
    parts.days === 0 ? `${String(parts.seconds).padStart(2, "0")}s` : null,
  ].filter(Boolean);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs font-medium tabular-nums",
        className,
      )}
      aria-live="polite"
    >
      <span className="text-muted-foreground">{label}</span>
      <span>{segments.join(" ")}</span>
    </span>
  );
}
