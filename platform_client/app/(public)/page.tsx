import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ChallengeCard } from "@/components/challenges/challenge-card";
import { OrgCard } from "@/components/organizations/org-card";
import { EmptyState } from "@/components/shared/empty-state";
import { assertData, serverGraphql } from "@/lib/graphql/server-fetch";
import {
  ArrowRight,
  Lightbulb,
  Rocket,
  Trophy,
  Users,
} from "lucide-react";

const LANDING_QUERY = /* GraphQL */ `
  query Landing {
    publicChallenges(first: 6) {
      edges {
        node {
          id
          orgId
          title
          slug
          description
          administrativeStatus
          operationalPhase
          tags
          submissionDeadline
          endsAt
        }
      }
    }
    publicOrganizations(first: 6) {
      edges {
        node {
          id
          name
          slug
          description
          logoUrl
          status
          visibility
        }
      }
    }
  }
`;

type LandingData = {
  publicChallenges: {
    edges: Array<{
      node: {
        id: string;
        orgId: string;
        title: string;
        slug: string;
        description: string | null;
        administrativeStatus: string;
        operationalPhase: string;
        tags: string[];
        submissionDeadline: string | null;
        endsAt: string | null;
      };
    }>;
  };
  publicOrganizations: {
    edges: Array<{
      node: {
        id: string;
        name: string;
        slug: string;
        description: string | null;
        logoUrl: string | null;
        status: string;
        visibility: string;
      };
    }>;
  };
};

export default async function LandingPage() {
  const res = await serverGraphql<LandingData>(LANDING_QUERY, {
    tags: ["public:challenges", "public:organizations"],
    revalidate: 300,
  });
  const data = res.data
    ? res.data
    : {
        publicChallenges: { edges: [] },
        publicOrganizations: { edges: [] },
      };

  // Prefer non-throwing for marketing home when API is down
  if (res.errors?.length && !res.data) {
    // still render marketing shell
  } else if (res.data) {
    try {
      assertData(res, "landing");
    } catch {
      /* soft fail */
    }
  }

  const challenges = data.publicChallenges.edges.map((e) => e.node);
  const orgs = data.publicOrganizations.edges.map((e) => e.node);

  return (
    <main>
      {/* Hero — conversion-focused, not centered card */}
      <section className="relative overflow-hidden border-b">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,var(--color-primary)/0.12,transparent_55%),radial-gradient(ellipse_at_bottom_left,var(--color-chart-2)/0.1,transparent_50%)]"
          aria-hidden
        />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-28">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              Innovation management
            </p>
            <h1 className="mt-3 font-heading text-4xl font-bold tracking-tight sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]">
              Run challenges that turn ideas into outcomes
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              Discover public competitions, join organizations, form teams, and
              ship submissions through structured, transparent workflows.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/challenges">
                  Browse challenges
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/register">Create free account</Link>
              </Button>
            </div>
          </div>
          <div className="relative hidden lg:block">
            <div className="rounded-2xl border bg-card/80 p-6 shadow-xl backdrop-blur">
              <p className="text-sm font-medium text-muted-foreground">
                How it works
              </p>
              <ol className="mt-4 space-y-4">
                {[
                  {
                    icon: Users,
                    title: "Join or register an organization",
                    body: "Apply as an org, accept an invite, or browse public orgs.",
                  },
                  {
                    icon: Lightbulb,
                    title: "Enter a challenge",
                    body: "Form a team, recruit via matchmaking, track deadlines.",
                  },
                  {
                    icon: Rocket,
                    title: "Submit and compete",
                    body: "Ship your work before the deadline; judges score on rubric.",
                  },
                  {
                    icon: Trophy,
                    title: "View published results",
                    body: "Official standings appear only after organizers publish a result snapshot.",
                  },
                ].map((step, i) => (
                  <li key={step.title} className="flex gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <step.icon className="size-4" aria-hidden />
                    </span>
                    <div>
                      <p className="font-medium">
                        <span className="text-muted-foreground">{i + 1}. </span>
                        {step.title}
                      </p>
                      <p className="text-sm text-muted-foreground">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight">
              Active public challenges
            </h2>
            <p className="mt-1 text-muted-foreground">
              Public competitions open for discovery
            </p>
          </div>
          <Button asChild variant="ghost">
            <Link href="/challenges">View all</Link>
          </Button>
        </div>
        {challenges.length === 0 ? (
          <EmptyState
            className="mt-8"
            title="No public challenges yet"
            description="Check back soon, or register an organization to publish the first one."
            action={
              <Button asChild>
                <Link href="/register">Get started</Link>
              </Button>
            }
          />
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {challenges.map((c) => (
              <ChallengeCard
                key={c.id}
                challenge={{
                  ...c,
                  href: `/challenges/${c.slug}`,
                }}
              />
            ))}
          </div>
        )}
      </section>

      <section className="border-t bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-heading text-2xl font-bold tracking-tight">
                Participating organizations
              </h2>
              <p className="mt-1 text-muted-foreground">
                Hosts of public innovation programs
              </p>
            </div>
            <Button asChild variant="ghost">
              <Link href="/organizations">Directory</Link>
            </Button>
          </div>
          {orgs.length === 0 ? (
            <EmptyState
              className="mt-8"
              title="No public organizations yet"
              description="Be the first to register your organization."
              action={
                <Button asChild>
                  <Link href="/app/orgs/new">Register organization</Link>
                </Button>
              }
            />
          ) : (
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {orgs.map((o) => (
                <OrgCard key={o.id} org={o} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-16 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight">
              Ready to host a challenge?
            </h2>
            <p className="mt-1 text-muted-foreground">
              Register your organization and publish when you are ready.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/register">Sign up</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/login">Sign in</Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}
