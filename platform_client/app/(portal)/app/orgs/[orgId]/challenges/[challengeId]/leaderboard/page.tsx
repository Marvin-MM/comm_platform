import { PublishedResults } from "@/components/results/published-results";
import { LeaderboardTable } from "@/components/judging/leaderboard-table";

type Props = {
  params: Promise<{ orgId: string; challengeId: string }>;
};

/**
 * Official participant view: immutable snapshot.
 * Organizer judging progress remains separate (live table labeled as non-official).
 */
export default async function LeaderboardPage({ params }: Props) {
  const { orgId, challengeId } = await params;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-heading text-xl font-bold">Official results</h2>
        <p className="text-sm text-muted-foreground">
          Only published immutable snapshots are official. Live scoring is not
          the public standings.
        </p>
      </div>
      <PublishedResults orgId={orgId} challengeId={challengeId} />

      <div className="space-y-3 border-t pt-8">
        <h3 className="font-semibold">Organizer scoring progress (non-official)</h3>
        <p className="text-xs text-muted-foreground">
          Mutable judge totals for operations only — not participant standings.
        </p>
        <LeaderboardTable
          orgId={orgId}
          challengeId={challengeId}
          autoRefresh
        />
      </div>
    </div>
  );
}
