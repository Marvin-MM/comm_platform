import { describe, expect, it } from "vitest"
import { validateProductionRealtimeTopology } from "@/lib/security/realtime-topology"

describe("production realtime topology", () => {
  it("accepts credential-compatible same-site HTTPS origins", () => {
    expect(
      validateProductionRealtimeTopology({
        appUrl: "https://app.example.com",
        sseUrl: "https://api.example.com/graphql",
        authSiteDomain: "example.com",
      })
    ).toMatchObject({ valid: true })
  })

  it("rejects cross-site, insecure, and credential-bearing endpoints", () => {
    const result = validateProductionRealtimeTopology({
      appUrl: "http://app.example.com",
      sseUrl: "https://user:secret@events.invalid/graphql?token=secret",
      authSiteDomain: "example.com",
    })
    expect(result.valid).toBe(false)
    expect(result.issues.join(" ")).toMatch(/HTTPS/)
    expect(result.issues.join(" ")).toMatch(/outside/)
    expect(result.issues.join(" ")).toMatch(/credentials/)
  })
})
