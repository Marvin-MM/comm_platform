import { NextResponse, type NextRequest } from "next/server"
import { validateProductionRealtimeTopology } from "@/lib/security/realtime-topology"

const SESSION_COOKIE = process.env.SESSION_COOKIE_NAME?.trim() || "imp_session"

if (process.env.DEPLOYMENT_PROFILE === "production") {
  const topology = validateProductionRealtimeTopology({
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "",
    sseUrl: process.env.NEXT_PUBLIC_SSE_URL ?? "",
    authSiteDomain: process.env.NEXT_PUBLIC_AUTH_SITE_DOMAIN ?? "",
  })
  if (!topology.valid) {
    throw new Error(
      `Invalid production realtime topology: ${topology.issues.join(" ")}`
    )
  }
}

function contentSecurityPolicy(nonce: string) {
  const scripts = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    process.env.NODE_ENV === "development" ? "'unsafe-eval'" : "",
  ]
    .filter(Boolean)
    .join(" ")

  const connectSources = ["'self'", "https://api.cloudinary.com"]
  const realtimeUrl = process.env.NEXT_PUBLIC_SSE_URL
  if (realtimeUrl) {
    try {
      const origin = new URL(realtimeUrl).origin
      if (
        origin.startsWith("https://") ||
        (process.env.NODE_ENV === "development" && origin.startsWith("http://"))
      ) {
        connectSources.push(origin)
      }
    } catch {
      // Invalid public environment is rejected by runtime validation.
    }
  }

  return [
    "default-src 'self'",
    `script-src ${scripts}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https://res.cloudinary.com",
    "font-src 'self' data:",
    `connect-src ${connectSources.join(" ")}`,
    "media-src 'self' https://res.cloudinary.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ")
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isPortal = pathname === "/app" || pathname.startsWith("/app/")

  if (isPortal && !request.cookies.get(SESSION_COOKIE)?.value) {
    const login = new URL("/login", request.url)
    login.searchParams.set("next", pathname + request.nextUrl.search)
    return NextResponse.redirect(login)
  }

  const nonce = btoa(crypto.randomUUID())
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-nonce", nonce)
  requestHeaders.set("Content-Security-Policy", contentSecurityPolicy(nonce))

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  })
  response.headers.set("Content-Security-Policy", contentSecurityPolicy(nonce))
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  response.headers.set("X-Content-Type-Options", "nosniff")
  response.headers.set("X-Frame-Options", "DENY")
  if (process.env.DEPLOYMENT_PROFILE === "production") {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload"
    )
  }
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()"
  )
  if (isPortal) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive")
    response.headers.set("Cache-Control", "private, no-store")
  }
  return response
}

export const config = {
  matcher: [
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
}
