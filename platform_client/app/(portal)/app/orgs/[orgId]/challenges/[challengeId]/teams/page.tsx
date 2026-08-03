import { TeamsClient } from "@/components/teams/teams-client";
import { MatchmakingBoard } from "@/components/teams/matchmaking-board";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Props = {
  params: Promise<{ orgId: string; challengeId: string }>;
};

export default async function TeamsPage({ params }: Props) {
  const { orgId, challengeId } = await params;
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-heading text-xl font-bold">Teams & matchmaking</h2>
        <p className="text-sm text-muted-foreground">
          Create or join teams with invite tokens. Post listings to find
          teammates.
        </p>
      </div>
      <Tabs defaultValue="teams">
        <TabsList>
          <TabsTrigger value="teams">Teams</TabsTrigger>
          <TabsTrigger value="matchmaking">Matchmaking</TabsTrigger>
        </TabsList>
        <TabsContent value="teams" className="mt-4">
          <TeamsClient orgId={orgId} challengeId={challengeId} />
        </TabsContent>
        <TabsContent value="matchmaking" className="mt-4">
          <MatchmakingBoard orgId={orgId} challengeId={challengeId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
