import { describe, expect, test } from "bun:test";
import { loadConfig, resetConfigCache } from "../../../src/shared/config/env";

const baseEnv = {
  NODE_ENV: "test",
  APP_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://imp_app:secret@localhost:5435/innovation_platform",
  GOOGLE_CLIENT_ID: "google-client",
  GOOGLE_CLIENT_SECRET: "google-secret",
  GOOGLE_REDIRECT_URI: "http://localhost:3000/auth/oauth/google/callback",
  GITHUB_CLIENT_ID: "github-client",
  GITHUB_CLIENT_SECRET: "github-secret",
  GITHUB_REDIRECT_URI: "http://localhost:3000/auth/oauth/github/callback",
  RESEND_API_KEY: "resend-key",
  EMAIL_FROM: "noreply@example.com",
  CLOUDINARY_CLOUD_NAME: "cloud",
  CLOUDINARY_API_KEY: "cloud-key",
  CLOUDINARY_API_SECRET: "cloud-secret",
  CODE_DIGEST_SECRET: "test-code-digest-secret-with-enough-length",
};

describe("loadConfig Redis aliases", () => {
  test("accepts remediation Redis variable names", () => {
    resetConfigCache();
    const cfg = loadConfig({
      ...baseEnv,
      CACHE_REDIS_URL: "redis://localhost:6382",
      QUEUE_REDIS_URL: "redis://localhost:6383",
      REALTIME_REDIS_URL: "redis://localhost:6385",
    });

    expect(cfg.REDIS_CACHE_URL).toBe("redis://localhost:6382");
    expect(cfg.REDIS_QUEUE_URL).toBe("redis://localhost:6383");
    expect(cfg.REDIS_REALTIME_URL).toBe("redis://localhost:6385");
    resetConfigCache();
  });

  test("accepts a same-site HTTPS production SSE deployment", () => {
    resetConfigCache();
    const cfg = loadConfig({
      ...baseEnv,
      NODE_ENV: "production",
      APP_URL: "https://api.example.com",
      AUTH_SITE_DOMAIN: "example.com",
      CSRF_TRUSTED_ORIGINS:
        "https://app.example.com,https://api.example.com",
      SESSION_COOKIE_NAME: "__Host-imp_session",
      COOKIE_SECURE: "true",
      COOKIE_DOMAIN: "",
      COOKIE_SAME_SITE: "lax",
      REDIS_CACHE_URL: "redis://cache.internal:6379",
      REDIS_QUEUE_URL: "redis://queue.internal:6379",
      REDIS_SESSION_URL: "redis://session.internal:6379",
      REDIS_REALTIME_URL: "redis://realtime.internal:6379",
      EMAIL_DELIVERY_ENCRYPTION_SECRET:
        "production-email-encryption-secret-long-enough",
      RESEND_WEBHOOK_SECRET: "whsec_production_resend_webhook_secret",
    });
    expect(cfg.AUTH_SITE_DOMAIN).toBe("example.com");
    expect(cfg.COOKIE_SAME_SITE).toBe("lax");
    // Production defaults enforce the §9.3 breach check and real email transport.
    expect(cfg.PASSWORD_BREACH_CHECK).toBe("hibp");
    expect(cfg.EMAIL_TRANSPORT).toBe("resend");
    resetConfigCache();
  });

  test("rejects insecure or cross-site production SSE configuration", () => {
    resetConfigCache();
    expect(() =>
      loadConfig({
        ...baseEnv,
        NODE_ENV: "production",
        APP_URL: "http://api.example.com",
        AUTH_SITE_DOMAIN: "example.com",
        CSRF_TRUSTED_ORIGINS: "https://client.other.test",
        SESSION_COOKIE_NAME: "imp_session",
        COOKIE_SECURE: "false",
        REDIS_CACHE_URL: "redis://cache.internal:6379",
        REDIS_QUEUE_URL: "redis://queue.internal:6379",
        REDIS_SESSION_URL: "redis://session.internal:6379",
        REDIS_REALTIME_URL: "redis://queue.internal:6379",
        EMAIL_DELIVERY_ENCRYPTION_SECRET:
          "production-email-encryption-secret-long-enough",
      }),
    ).toThrow(/APP_URL must use HTTPS|outside AUTH_SITE_DOMAIN/);
    resetConfigCache();
  });
});

describe("production hardening guards", () => {
  const productionEnv = {
    ...baseEnv,
    NODE_ENV: "production",
    APP_URL: "https://api.example.com",
    AUTH_SITE_DOMAIN: "example.com",
    CSRF_TRUSTED_ORIGINS: "https://app.example.com",
    SESSION_COOKIE_NAME: "__Host-imp_session",
    COOKIE_SECURE: "true",
    REDIS_CACHE_URL: "redis://cache.internal:6379",
    REDIS_QUEUE_URL: "redis://queue.internal:6379",
    REDIS_SESSION_URL: "redis://session.internal:6379",
    REDIS_REALTIME_URL: "redis://realtime.internal:6379",
    EMAIL_DELIVERY_ENCRYPTION_SECRET:
      "production-email-encryption-secret-long-enough",
    RESEND_WEBHOOK_SECRET: "whsec_production_resend_webhook_secret",
  };

  test("refuses to disable the compromised-password check in production", () => {
    resetConfigCache();
    expect(() =>
      loadConfig({ ...productionEnv, PASSWORD_BREACH_CHECK: "off" }),
    ).toThrow(/PASSWORD_BREACH_CHECK/);
    resetConfigCache();
  });

  test("refuses the capture email transport in production", () => {
    resetConfigCache();
    expect(() =>
      loadConfig({ ...productionEnv, EMAIL_TRANSPORT: "capture" }),
    ).toThrow(/EMAIL_TRANSPORT/);
    resetConfigCache();
  });

  test("requires a Resend webhook secret in production", () => {
    resetConfigCache();
    expect(() =>
      loadConfig({ ...productionEnv, RESEND_WEBHOOK_SECRET: "" }),
    ).toThrow(/RESEND_WEBHOOK_SECRET/);
    resetConfigCache();
  });

  test("production introspection requires persisted operations", () => {
    resetConfigCache();
    expect(() =>
      loadConfig({ ...productionEnv, GRAPHQL_INTROSPECTION: "on" }),
    ).toThrow(/PERSISTED_QUERIES_ENFORCED/);
    resetConfigCache();

    const cfg = loadConfig({
      ...productionEnv,
      GRAPHQL_INTROSPECTION: "on",
      PERSISTED_QUERIES_ENFORCED: "true",
    });
    expect(cfg.GRAPHQL_INTROSPECTION).toBe("on");
    resetConfigCache();
  });

  test("defaults keep introspection closed in production", () => {
    resetConfigCache();
    const cfg = loadConfig(productionEnv);
    // `auto` resolves to disabled outside development; the enforcing plugin owns that.
    expect(cfg.GRAPHQL_INTROSPECTION).toBe("auto");
    resetConfigCache();
  });
});
