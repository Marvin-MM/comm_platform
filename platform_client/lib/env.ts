import { createEnv } from "@t3-oss/env-nextjs"
import { z } from "zod"

export const env = createEnv({
  server: {
    BACKEND_URL: z.string().url(),
    SESSION_COOKIE_NAME: z.string().min(1).default("imp_session"),
    /** HMAC secret for /api/revalidate (backend outbox callback) */
    REVALIDATE_SECRET: z.string().min(16).optional(),
    UPSTASH_REDIS_REST_URL: z.string().url().optional(),
    UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
    RESET_GRANT_COOKIE_NAME: z
      .string()
      .min(1)
      .default("imp_password_reset_grant"),
    TEAM_INVITATION_COOKIE_NAME: z
      .string()
      .min(1)
      .default("imp_team_invitation"),
    RESET_GRANT_COOKIE_SECURE: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    TELEMETRY_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(0),
    DEPLOYMENT_PROFILE: z.enum(["local", "production"]).default("local"),
  },
  client: {
    NEXT_PUBLIC_APP_URL: z.string().url(),
    NEXT_PUBLIC_SSE_URL: z.string().url().optional(),
    NEXT_PUBLIC_AUTH_SITE_DOMAIN: z.string().min(1).optional(),
    NEXT_PUBLIC_REALTIME_MODE: z.enum(["polling", "sse"]).default("polling"),
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),
  },
  runtimeEnv: {
    BACKEND_URL: process.env.BACKEND_URL,
    SESSION_COOKIE_NAME: process.env.SESSION_COOKIE_NAME,
    REVALIDATE_SECRET: process.env.REVALIDATE_SECRET,
    UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
    RESET_GRANT_COOKIE_NAME: process.env.RESET_GRANT_COOKIE_NAME,
    TEAM_INVITATION_COOKIE_NAME: process.env.TEAM_INVITATION_COOKIE_NAME,
    RESET_GRANT_COOKIE_SECURE: process.env.RESET_GRANT_COOKIE_SECURE,
    TELEMETRY_SAMPLE_RATE: process.env.TELEMETRY_SAMPLE_RATE,
    DEPLOYMENT_PROFILE: process.env.DEPLOYMENT_PROFILE,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SSE_URL: process.env.NEXT_PUBLIC_SSE_URL,
    NEXT_PUBLIC_AUTH_SITE_DOMAIN: process.env.NEXT_PUBLIC_AUTH_SITE_DOMAIN,
    NEXT_PUBLIC_REALTIME_MODE: process.env.NEXT_PUBLIC_REALTIME_MODE,
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME:
      process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  },
  emptyStringAsUndefined: true,
  skipValidation: process.env.SKIP_ENV_VALIDATION === "1",
})
