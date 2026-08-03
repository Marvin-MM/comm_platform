import { expect, test } from "@playwright/test"

const budgets = [
  { name: "landing", route: "/", loadMs: 5_000, bytes: 1_500_000 },
  {
    name: "challenge discovery",
    route: "/challenges",
    loadMs: 8_000,
    bytes: 1_800_000,
  },
  { name: "login", route: "/login", loadMs: 5_000, bytes: 1_200_000 },
] as const

for (const budget of budgets) {
  test(`${budget.name} stays within browser navigation budgets`, async ({
    page,
  }) => {
    let transferredBytes = 0
    page.on("response", async (response) => {
      const value = Number((await response.allHeaders())["content-length"] ?? 0)
      if (Number.isFinite(value)) transferredBytes += value
    })
    await page.goto(budget.route, { waitUntil: "load" })
    const metrics = await page.evaluate(() => {
      const navigation = performance.getEntriesByType(
        "navigation"
      )[0] as PerformanceNavigationTiming
      return {
        loadMs: navigation.loadEventEnd - navigation.startTime,
        domInteractiveMs: navigation.domInteractive - navigation.startTime,
      }
    })
    expect(metrics.loadMs).toBeLessThan(budget.loadMs)
    expect(metrics.domInteractiveMs).toBeLessThan(budget.loadMs)
    expect(transferredBytes).toBeLessThan(budget.bytes)
  })
}

test("landing page has no large layout shift", async ({ page }) => {
  await page.addInitScript(() => {
    ;(window as Window & { __layoutShift?: number }).__layoutShift = 0
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<
        PerformanceEntry & { value: number; hadRecentInput: boolean }
      >) {
        if (!entry.hadRecentInput) {
          ;(window as Window & { __layoutShift?: number }).__layoutShift! +=
            entry.value
        }
      }
    }).observe({ type: "layout-shift", buffered: true })
  })
  await page.goto("/", { waitUntil: "networkidle" })
  const cls = await page.evaluate(
    () => (window as Window & { __layoutShift?: number }).__layoutShift ?? 0
  )
  expect(cls).toBeLessThan(0.1)
})
