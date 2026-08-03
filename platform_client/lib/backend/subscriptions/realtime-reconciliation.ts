export type RealtimeDomain =
  | "results"
  | "announcements"
  | "submissions"
  | "work";

export function realtimeDomains(type?: string): ReadonlySet<RealtimeDomain> {
  const normalized = type?.toLowerCase() ?? "";
  const domains = new Set<RealtimeDomain>(["work"]);
  if (
    !normalized ||
    normalized.includes("result") ||
    normalized.includes("score") ||
    normalized.includes("judg")
  ) {
    domains.add("results");
  }
  if (!normalized || normalized.includes("announcement")) {
    domains.add("announcements");
  }
  if (
    !normalized ||
    normalized.includes("submission") ||
    normalized.includes("team")
  ) {
    domains.add("submissions");
  }
  // Unknown event types must trigger a full authoritative reconciliation.
  if (domains.size === 1) {
    domains.add("results");
    domains.add("announcements");
    domains.add("submissions");
  }
  return domains;
}

export function assessSequence(
  previous: bigint | null,
  incoming: string,
): { accept: boolean; gap: boolean; next: bigint | null } {
  if (!/^\d+$/.test(incoming)) {
    return { accept: false, gap: false, next: previous };
  }
  const value = BigInt(incoming);
  if (previous !== null && value <= previous) {
    return { accept: false, gap: false, next: previous };
  }
  return {
    accept: true,
    gap: previous !== null && value > previous + BigInt(1),
    next: value,
  };
}
