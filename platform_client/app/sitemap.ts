import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import {
  PUBLIC_CHALLENGES_QUERY,
  PUBLIC_ORGS_QUERY,
  type ChallengeNode,
  type OrgNode,
} from "@/lib/graphql/public-queries";
import { serverGraphql } from "@/lib/graphql/server-fetch";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env.NEXT_PUBLIC_APP_URL;
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/challenges`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/organizations`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/legal/terms`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/legal/privacy`, changeFrequency: "yearly", priority: 0.2 },
  ];

  try {
    const [chRes, orgRes] = await Promise.all([
      serverGraphql<{
        publicChallenges: { edges: Array<{ node: ChallengeNode }> };
      }>(PUBLIC_CHALLENGES_QUERY, {
        variables: { first: 100 },
        // Must match the tags `/api/revalidate` derives from backend events, or the
        // sitemap only ever expires on its own timer and never on a real publish.
        tags: ["public:challenges", "sitemap"],
        revalidate: 3600,
      }),
      serverGraphql<{
        publicOrganizations: { edges: Array<{ node: OrgNode }> };
      }>(PUBLIC_ORGS_QUERY, {
        variables: { first: 100 },
        tags: ["public:organizations", "sitemap"],
        revalidate: 3600,
      }),
    ]);

    const challenges =
      chRes.data?.publicChallenges.edges.map(({ node }) => ({
        url: `${base}/challenges/${node.slug}`,
        changeFrequency: "daily" as const,
        priority: 0.7,
      })) ?? [];

    const orgs =
      orgRes.data?.publicOrganizations.edges.map(({ node }) => ({
        url: `${base}/organizations/${node.slug}`,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })) ?? [];

    return [...staticRoutes, ...challenges, ...orgs];
  } catch {
    // Backend may be offline at build time — still emit static routes
    return staticRoutes;
  }
}
