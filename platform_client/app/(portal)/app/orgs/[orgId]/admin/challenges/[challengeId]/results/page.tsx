import { LeaderboardTable } from "@/components/judging/leaderboard-table";
import { JudgingPolicyEditor } from "@/components/judging/judging-policy-editor";
import { ResultPreparation } from "@/components/results/result-preparation";
import {
  Page,
  PageHeader,
  PageSections,
  Section,
} from "@/components/design-system/layout";

type Props = {
  params: Promise<{ orgId: string; challengeId: string }>;
};

/**
 * The organizer results workflow (§26.2).
 *
 * Deliberately ordered as three separate things rather than one screen of numbers:
 *
 *  1. **The rules** — the aggregation policy. It has to be settled *before* results mean
 *     anything, and until this editor existed it could not be seen or changed at all.
 *  2. **Readiness and publication** — what is complete, what is missing, and the deliberate
 *     act of publishing an immutable snapshot.
 *  3. **The live judging projection** — explicitly labelled non-official, because it is
 *     mutable and must never be mistaken for a published result.
 */
export default async function ResultsPage({ params }: Props) {
  const { orgId, challengeId } = await params;

  return (
    <Page density="admin" width="full">
      <PageSections>
        <PageHeader
          title="Results"
          description="Set the scoring rules, check readiness, then publish an immutable snapshot."
        />

        <Section
          title="Aggregation policy"
          description="How individual scorecards become one ranked result. Fix this before judging begins — an active policy cannot be edited."
          headingLevel={2}
        >
          <JudgingPolicyEditor orgId={orgId} challengeId={challengeId} />
        </Section>

        <Section
          title="Readiness and publication"
          description="Publishing creates a new immutable snapshot. Corrections supersede rather than overwrite."
          headingLevel={2}
        >
          <ResultPreparation orgId={orgId} challengeId={challengeId} />
        </Section>

        <Section
          title="Live judging progress"
          description="A mutable projection of scoring in progress. This is not an official result and is never shown to participants."
          headingLevel={2}
        >
          <LeaderboardTable orgId={orgId} challengeId={challengeId} autoRefresh />
        </Section>
      </PageSections>
    </Page>
  );
}
