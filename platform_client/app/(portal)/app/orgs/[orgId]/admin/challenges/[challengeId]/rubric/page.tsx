import { RubricEditor } from "@/components/judging/rubric-editor";
import { TrackEditor } from "@/components/challenges/track-editor";
import { serverGraphql } from "@/lib/graphql/server-fetch";

type Props = {
  params: Promise<{ orgId: string; challengeId: string }>;
};

export default async function RubricPage({ params }: Props) {
  const { orgId, challengeId } = await params;
  const res = await serverGraphql<{
    challenge: { administrativeStatus: string } | null;
  }>(
    `query Challenge($id: ID!) {
      challenge(id: $id) { administrativeStatus }
    }`,
    {
      variables: { id: challengeId },
      withCredentials: true,
      revalidate: false,
    },
  );
  const status = res.data?.challenge?.administrativeStatus ?? "DRAFT";
  const tracksEditable = status === "DRAFT" || status === "PUBLISHED";

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <div>
          <h2 className="font-heading text-xl font-bold">Rubric</h2>
          <p className="text-sm text-muted-foreground">
            Define scoring criteria, max scores, and weights. Judges score by
            criterion ID.
          </p>
        </div>
        <RubricEditor orgId={orgId} challengeId={challengeId} />
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-heading text-xl font-bold">Tracks</h2>
          <p className="text-sm text-muted-foreground">
            Optional themed tracks for submissions.
          </p>
        </div>
        <TrackEditor
          orgId={orgId}
          challengeId={challengeId}
          editable={tracksEditable}
        />
      </section>
    </div>
  );
}
