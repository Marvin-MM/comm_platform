import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

const seeded = {
  email: process.env.E2E_USER_EMAIL,
  password: process.env.E2E_USER_PASSWORD,
  orgId: process.env.E2E_ORG_ID,
  challengeId: process.env.E2E_CHALLENGE_ID,
  teamId: process.env.E2E_TEAM_ID,
  judgeSubmissionId: process.env.E2E_JUDGE_SUBMISSION_ID,
}
const missing = Object.entries(seeded)
  .filter(([key, value]) => key !== "judgeSubmissionId" && !value)
  .map(([key]) => key)

if (process.env.REQUIRE_SEEDED_E2E === "1" && missing.length > 0) {
  throw new Error(`Seeded E2E requires: ${missing.join(", ")}`)
}

test.describe("seeded backend domain workflows", () => {
  test.skip(
    missing.length > 0,
    "Seeded backend fixture variables are not configured"
  )
  test.describe.configure({ mode: "serial" })

  test.beforeEach(async ({ page }) => login(page))

  test("team roster and direct submission discovery power the workspaces", async ({
    page,
  }) => {
    const data = await graphql<{
      teamRoster: Array<{
        userId: string
        participantId: string
        status: string
      }>
      teamSubmission: { id: string; teamId: string; status: string } | null
    }>(
      page,
      `
        query SeededTeam($orgId: ID!, $teamId: ID!) {
          teamRoster(orgId: $orgId, teamId: $teamId) {
            userId
            participantId
            status
          }
          teamSubmission(orgId: $orgId, teamId: $teamId) {
            id
            teamId
            status
          }
        }
      `,
      { orgId: seeded.orgId, teamId: seeded.teamId }
    )
    expect(data.errors).toBeUndefined()
    expect(data.data?.teamRoster.length).toBeGreaterThan(0)

    await page.goto(
      `/app/orgs/${seeded.orgId}/challenges/${seeded.challengeId}/teams/${seeded.teamId}`
    )
    await expect(page.getByRole("heading", { name: "Roster" })).toBeVisible()
    await page.goto(
      `/app/orgs/${seeded.orgId}/challenges/${seeded.challengeId}/submit?teamId=${seeded.teamId}`
    )
    await expect(page.getByText(/team workspace/i)).toBeVisible()
  })

  test("roster locking uses optimistic versioning and restores the fixture", async ({
    page,
  }) => {
    test.skip(
      process.env.E2E_ALLOW_MUTATIONS !== "1",
      "Mutation fixture is not enabled"
    )
    const current = await graphql<{
      teamsForChallenge: {
        edges: Array<{
          node: { id: string; rosterLocked: boolean; version: number }
        }>
      }
    }>(
      page,
      `
        query SeededTeams($orgId: ID!, $challengeId: ID!) {
          teamsForChallenge(
            orgId: $orgId
            challengeId: $challengeId
            first: 100
          ) {
            edges {
              node {
                id
                rosterLocked
                version
              }
            }
          }
        }
      `,
      { orgId: seeded.orgId, challengeId: seeded.challengeId }
    )
    const team = current.data?.teamsForChallenge.edges.find(
      (edge) => edge.node.id === seeded.teamId
    )?.node
    expect(team).toBeTruthy()
    const changed = await graphql<{
      setTeamRosterLock: { rosterLocked: boolean; version: number }
    }>(
      page,
      `
        mutation SeededRosterLock(
          $orgId: ID!
          $teamId: ID!
          $locked: Boolean!
          $expectedVersion: Int!
          $reason: String!
        ) {
          setTeamRosterLock(
            orgId: $orgId
            teamId: $teamId
            locked: $locked
            expectedVersion: $expectedVersion
            reason: $reason
          ) {
            rosterLocked
            version
          }
        }
      `,
      {
        orgId: seeded.orgId,
        teamId: seeded.teamId,
        locked: !team!.rosterLocked,
        expectedVersion: team!.version,
        reason: "Automated release verification",
      }
    )
    expect(changed.data?.setTeamRosterLock.rosterLocked).toBe(
      !team!.rosterLocked
    )
    const restored = await graphql(
      page,
      `
        mutation SeededRosterRestore(
          $orgId: ID!
          $teamId: ID!
          $locked: Boolean!
          $expectedVersion: Int!
          $reason: String!
        ) {
          setTeamRosterLock(
            orgId: $orgId
            teamId: $teamId
            locked: $locked
            expectedVersion: $expectedVersion
            reason: $reason
          ) {
            rosterLocked
            version
          }
        }
      `,
      {
        orgId: seeded.orgId,
        teamId: seeded.teamId,
        locked: team!.rosterLocked,
        expectedVersion: changed.data!.setTeamRosterLock.version,
        reason: "Restore automated release fixture",
      }
    )
    expect(restored.errors).toBeUndefined()
  })

  test("judge explicitly records no conflict before scoring", async ({
    page,
  }) => {
    test.skip(
      !seeded.judgeSubmissionId,
      "Judge submission fixture is not configured"
    )
    const response = await graphql<{ confirmJudgeNoConflict: boolean }>(
      page,
      `
        mutation SeededNoConflict(
          $orgId: ID!
          $challengeId: ID!
          $submissionId: ID
        ) {
          confirmJudgeNoConflict(
            orgId: $orgId
            challengeId: $challengeId
            submissionId: $submissionId
          )
        }
      `,
      {
        orgId: seeded.orgId,
        challengeId: seeded.challengeId,
        submissionId: seeded.judgeSubmissionId,
      }
    )
    expect(response.errors).toBeUndefined()
    expect(response.data?.confirmJudgeNoConflict).toBe(true)
  })

  test("critical authenticated pages pass automated accessibility checks", async ({
    page,
  }) => {
    for (const route of [
      `/app/orgs/${seeded.orgId}/challenges/${seeded.challengeId}/teams/${seeded.teamId}`,
      `/app/orgs/${seeded.orgId}/challenges/${seeded.challengeId}/submit?teamId=${seeded.teamId}`,
    ]) {
      await page.goto(route)
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze()
      expect(results.violations).toEqual([])
    }
  })

  test("code requests expose enumeration-safe resend timing", async ({
    page,
  }) => {
    const response = await graphql<{
      requestPasswordResetCode: {
        ok: boolean
        challengeId: string | null
        retryAfterSeconds: number
        nextRequestAt: string
      }
    }>(
      page,
      `
        mutation Timing($email: String!) {
          requestPasswordResetCode(email: $email) {
            ok
            challengeId
            retryAfterSeconds
            nextRequestAt
          }
        }
      `,
      { email: `release-${Date.now()}@example.invalid` }
    )
    expect(response.errors).toBeUndefined()
    expect(response.data?.requestPasswordResetCode).toMatchObject({
      ok: true,
      challengeId: null,
    })
    expect(
      response.data!.requestPasswordResetCode.retryAfterSeconds
    ).toBeGreaterThan(0)
    expect(
      Date.parse(response.data!.requestPasswordResetCode.nextRequestAt)
    ).toBeGreaterThan(Date.now())
  })
})

async function login(page: Page) {
  await page.goto("/login")
  await page.getByLabel("Email").fill(seeded.email!)
  await page.locator("#password").fill(seeded.password!)
  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page).toHaveURL(/\/app(?:\/|$)/)
}

async function graphql<T>(
  page: Page,
  query: string,
  variables: Record<string, unknown>
) {
  return page.evaluate(
    async ({ query, variables }) => {
      const response = await fetch("/api/graphql", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", "x-graphql-csrf": "1" },
        body: JSON.stringify({ query, variables }),
      })
      return (await response.json()) as {
        data?: T
        errors?: Array<{ message: string; extensions?: { code?: string } }>
      }
    },
    { query, variables }
  )
}
