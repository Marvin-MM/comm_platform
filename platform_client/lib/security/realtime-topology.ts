import { z } from "zod"

const topologySchema = z.object({
  appUrl: z.string().url(),
  sseUrl: z.string().url(),
  authSiteDomain: z.string().trim().min(1),
})

export type RealtimeTopology = z.infer<typeof topologySchema>

export function validateProductionRealtimeTopology(input: RealtimeTopology) {
  const parsed = topologySchema.parse(input)
  const app = new URL(parsed.appUrl)
  const sse = new URL(parsed.sseUrl)
  const site = parsed.authSiteDomain.replace(/^\./, "").toLowerCase()
  const issues: string[] = []

  if (app.protocol !== "https:")
    issues.push("The public app URL must use HTTPS.")
  if (sse.protocol !== "https:")
    issues.push("The GraphQL SSE URL must use HTTPS.")
  if (!belongsToSite(app.hostname, site)) {
    issues.push("The app hostname is outside NEXT_PUBLIC_AUTH_SITE_DOMAIN.")
  }
  if (!belongsToSite(sse.hostname, site)) {
    issues.push("The SSE hostname is outside NEXT_PUBLIC_AUTH_SITE_DOMAIN.")
  }
  if (!sse.pathname.endsWith("/graphql")) {
    issues.push(
      "NEXT_PUBLIC_SSE_URL must target the backend /graphql endpoint."
    )
  }
  if (sse.username || sse.password || sse.search || sse.hash) {
    issues.push(
      "The SSE URL must not contain credentials, query parameters, or a fragment."
    )
  }

  return {
    valid: issues.length === 0,
    issues,
    appOrigin: app.origin,
    sseOrigin: sse.origin,
  }
}

function belongsToSite(hostname: string, site: string) {
  const host = hostname.toLowerCase()
  return host === site || host.endsWith(`.${site}`)
}
