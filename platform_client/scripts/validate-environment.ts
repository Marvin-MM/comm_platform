import { readFile } from "node:fs/promises"
import path from "node:path"
import { validateProductionRealtimeTopology } from "../lib/security/realtime-topology"

const requiredExampleKeys = [
  "BACKEND_URL",
  "SESSION_COOKIE_NAME",
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_REALTIME_MODE",
  "NEXT_PUBLIC_SSE_URL",
  "NEXT_PUBLIC_AUTH_SITE_DOMAIN",
  "DEPLOYMENT_PROFILE",
  "RESET_GRANT_COOKIE_NAME",
  "RESET_GRANT_COOKIE_SECURE",
  "REVALIDATE_SECRET",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "TELEMETRY_SAMPLE_RATE",
] as const

const example = await readFile(
  path.resolve(import.meta.dirname, "../.env.example"),
  "utf8"
)
const exampleKeys = new Set(
  example
    .split(/\r?\n/)
    .map((line) => line.match(/^([A-Z][A-Z0-9_]*)=/)?.[1])
    .filter((key): key is string => Boolean(key))
)
const missing = requiredExampleKeys.filter((key) => !exampleKeys.has(key))
if (missing.length > 0) {
  throw new Error(`.env.example is missing: ${missing.join(", ")}`)
}

if (process.env.DEPLOYMENT_PROFILE === "production") {
  const required = [
    "BACKEND_URL",
    "NEXT_PUBLIC_APP_URL",
    "NEXT_PUBLIC_SSE_URL",
    "NEXT_PUBLIC_AUTH_SITE_DOMAIN",
    "REVALIDATE_SECRET",
    "UPSTASH_REDIS_REST_URL",
    "UPSTASH_REDIS_REST_TOKEN",
  ] as const
  const absent = required.filter((key) => !process.env[key]?.trim())
  if (absent.length > 0) {
    throw new Error(`Production environment is missing: ${absent.join(", ")}`)
  }
  if (process.env.NEXT_PUBLIC_REALTIME_MODE !== "sse") {
    throw new Error(
      "Production releases must set NEXT_PUBLIC_REALTIME_MODE=sse."
    )
  }
  if (process.env.RESET_GRANT_COOKIE_SECURE !== "true") {
    throw new Error("Production releases must use a Secure reset-grant cookie.")
  }

  const topology = validateProductionRealtimeTopology({
    appUrl: process.env.NEXT_PUBLIC_APP_URL!,
    sseUrl: process.env.NEXT_PUBLIC_SSE_URL!,
    authSiteDomain: process.env.NEXT_PUBLIC_AUTH_SITE_DOMAIN!,
  })
  if (!topology.valid) throw new Error(topology.issues.join(" "))
}

console.log(
  process.env.DEPLOYMENT_PROFILE === "production"
    ? "Environment contract and production SSE topology are valid."
    : "Environment example contract is synchronized (local profile)."
)
