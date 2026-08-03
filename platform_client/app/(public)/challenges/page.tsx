import Link from "next/link"
import type { Metadata } from "next"
import { ChallengeCard } from "@/components/challenges/challenge-card"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import {
  PUBLIC_CHALLENGES_QUERY,
  type ChallengeNode,
} from "@/lib/graphql/public-queries"
import { serverGraphql } from "@/lib/graphql/server-fetch"
import { ChallengeFilters } from "./challenge-filters"

export const metadata: Metadata = {
  title: "Challenges",
  description: "Browse public innovation challenges and competitions.",
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export default async function ChallengesBrowsePage({
  searchParams,
}: {
  searchParams: SearchParams
}) {
  const sp = await searchParams
  const search = typeof sp.q === "string" ? sp.q : undefined
  const tags = typeof sp.tags === "string" ? parseTags(sp.tags) : []
  const startsAfter = parseDateFilter(sp.startsAfter, "start")
  const startsBefore = parseDateFilter(sp.startsBefore, "end")
  const endsAfter = parseDateFilter(sp.endsAfter, "start")
  const endsBefore = parseDateFilter(sp.endsBefore, "end")
  const registrationOpenOnly = sp.registrationOpen === "1"
  const submissionsOpenOnly = sp.submissionsOpen === "1"
  const after = typeof sp.after === "string" ? sp.after : undefined

  const res = await serverGraphql<{
    publicChallenges: {
      edges: Array<{ cursor: string; node: ChallengeNode }>
      pageInfo: { hasNextPage: boolean; endCursor: string | null }
    }
  }>(PUBLIC_CHALLENGES_QUERY, {
    variables: {
      search: search || null,
      tagsAny: tags.length > 0 ? tags : null,
      administrativeStatus: "PUBLISHED",
      startsAfter,
      startsBefore,
      endsAfter,
      endsBefore,
      registrationOpenOnly,
      submissionsOpenOnly,
      after: after || null,
      first: 20,
    },
    tags: ["public:challenges"],
    revalidate: 300,
  })

  const edges = res.data?.publicChallenges.edges ?? []
  const pageInfo = res.data?.publicChallenges.pageInfo ?? {
    hasNextPage: false,
    endCursor: null,
  }

  const nextHref =
    pageInfo.hasNextPage && pageInfo.endCursor
      ? (() => {
          const p = new URLSearchParams()
          if (search) p.set("q", search)
          if (tags.length > 0) p.set("tags", tags.join(", "))
          copyFilter(sp, p, "startsAfter")
          copyFilter(sp, p, "startsBefore")
          copyFilter(sp, p, "endsAfter")
          copyFilter(sp, p, "endsBefore")
          copyFilter(sp, p, "registrationOpen")
          copyFilter(sp, p, "submissionsOpen")
          p.set("after", pageInfo.endCursor)
          return `/challenges?${p.toString()}`
        })()
      : null

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2 border-b pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight">
            Challenges
          </h1>
          <p className="mt-1 text-muted-foreground">
            Filter and share discovery links — every filter lives in the URL.
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <ChallengeFilters
            initial={{
              q: search ?? "",
              tags: tags.join(", "),
              startsAfter: dateParam(sp.startsAfter),
              startsBefore: dateParam(sp.startsBefore),
              endsAfter: dateParam(sp.endsAfter),
              endsBefore: dateParam(sp.endsBefore),
              registrationOpen: registrationOpenOnly,
              submissionsOpen: submissionsOpenOnly,
            }}
          />
        </aside>

        <section>
          {res.errors?.length && !res.data ? (
            <EmptyState
              title="Could not load challenges"
              description={res.errors[0]?.message ?? "API unavailable"}
            />
          ) : edges.length === 0 ? (
            <EmptyState
              title="No challenges match"
              description="Try clearing filters or broadening your search."
              action={
                <Button asChild variant="outline">
                  <Link href="/challenges">Clear filters</Link>
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                {edges.map(({ node }) => (
                  <ChallengeCard
                    key={node.id}
                    challenge={{
                      ...node,
                      href: `/challenges/${node.slug}`,
                    }}
                  />
                ))}
              </div>
              {nextHref ? (
                <div className="mt-8 flex justify-center">
                  <Button asChild variant="outline">
                    <Link href={nextHref}>Load more</Link>
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </main>
  )
}

function dateParam(value: string | string[] | undefined) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value
    : ""
}

function parseDateFilter(
  value: string | string[] | undefined,
  boundary: "start" | "end"
) {
  const date = dateParam(value)
  if (!date) return null
  return `${date}T${boundary === "start" ? "00:00:00.000" : "23:59:59.999"}Z`
}

function parseTags(value: string) {
  return [
    ...new Set(
      value
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
    ),
  ].slice(0, 10)
}

function copyFilter(
  source: Record<string, string | string[] | undefined>,
  target: URLSearchParams,
  key: string
) {
  const value = source[key]
  if (typeof value === "string") target.set(key, value)
}
