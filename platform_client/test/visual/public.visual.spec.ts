import { expect, test } from "@playwright/test"

test.use({ colorScheme: "light" })

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
})

for (const [name, route] of [
  ["landing", "/"],
  ["challenge-discovery", "/challenges"],
  ["login", "/login"],
  ["password-reset", "/reset-password"],
] as const) {
  test(`${name} visual baseline`, async ({ page }) => {
    await page.goto(route)
    await page.locator("body").waitFor()
    await expect(page).toHaveScreenshot(`${name}.png`, {
      fullPage: true,
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: 0.01,
    })
  })
}
