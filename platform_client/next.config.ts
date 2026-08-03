import type { NextConfig } from "next";

const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const isProduction = process.env.DEPLOYMENT_PROFILE === "production";

/**
 * Baseline headers for responses the proxy never sees.
 *
 * `proxy.ts` owns the nonce-based CSP and applies the rest of the security headers, but its
 * matcher deliberately skips `_next/static`, `_next/image`, `favicon.ico`, `robots.txt`,
 * `sitemap.xml` **and every prefetch request** — so those responses carried no `nosniff`, no
 * frame protection, and no HSTS. HSTS in particular has to be on *every* response to be
 * meaningful, since a single un-covered response is the one an attacker aims at.
 *
 * CSP is not duplicated here: it needs a per-request nonce, which static config cannot supply.
 */
const baselineSecurityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  ...(isProduction
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  turbopack: {
    root: import.meta.dirname,
  },
  // Nothing is gained by advertising the framework and version.
  poweredByHeader: false,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        // Scoped to this account's path so the image optimizer cannot be used as an open
        // proxy for arbitrary Cloudinary accounts.
        pathname: cloudName ? `/${cloudName}/**` : "/**",
      },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: baselineSecurityHeaders }];
  },
};

export default nextConfig;
