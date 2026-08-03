import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"

const publicRoutes = [
  ["landing", "/"],
  ["challenge discovery", "/challenges"],
  ["login", "/login"],
  ["registration", "/register"],
  ["email verification", "/verify-email"],
  ["password reset request", "/forgot-password"],
] as const

for (const [name, route] of publicRoutes) {
  test(`${name} has no detectable WCAG A/AA violations`, async ({ page }) => {
    await page.goto(route)
    await page.locator("body").waitFor()
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze()
    expect(results.violations).toEqual([])
  })
}

test("skip link moves keyboard focus to public content", async ({ page }) => {
  await page.goto("/login")
  await page.keyboard.press("Tab")
  const skip = page.getByRole("link", { name: "Skip to main content" })
  await expect(skip).toBeFocused()
  await skip.press("Enter")
  await expect(page.locator("#main-content")).toBeFocused()
})

test("reduced motion disables nonessential animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  const animationDuration = await page
    .locator("body")
    .evaluate((body) => getComputedStyle(body).animationDuration)
  expect(Number.parseFloat(animationDuration)).toBeLessThanOrEqual(0.001)
})
