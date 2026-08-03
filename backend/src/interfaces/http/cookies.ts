import type { AppConfig } from "../../shared/config/env";

export function buildSessionCookie(config: AppConfig, sessionId: string): string {
  const parts = [
    `${config.SESSION_COOKIE_NAME}=${encodeURIComponent(sessionId)}`,
    "Path=/",
    "HttpOnly",
    `SameSite=${formatSameSite(config.COOKIE_SAME_SITE)}`,
    `Max-Age=${config.SESSION_ABSOLUTE_TTL_SECONDS}`,
  ];
  if (config.COOKIE_SECURE) {
    parts.push("Secure");
  }
  if (config.COOKIE_DOMAIN) {
    parts.push(`Domain=${config.COOKIE_DOMAIN}`);
  }
  return parts.join("; ");
}

export function clearSessionCookie(config: AppConfig): string {
  const parts = [
    `${config.SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    `SameSite=${formatSameSite(config.COOKIE_SAME_SITE)}`,
    "Max-Age=0",
  ];
  if (config.COOKIE_SECURE) {
    parts.push("Secure");
  }
  if (config.COOKIE_DOMAIN) {
    parts.push(`Domain=${config.COOKIE_DOMAIN}`);
  }
  return parts.join("; ");
}

function formatSameSite(value: "lax" | "strict"): "Lax" | "Strict" {
  return value === "strict" ? "Strict" : "Lax";
}
