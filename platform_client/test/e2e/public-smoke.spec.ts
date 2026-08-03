import { test, expect } from "@playwright/test";

test.describe("public smoke", () => {
  test("landing renders hero and navigation", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: /run challenges that turn ideas into outcomes/i,
      }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /browse challenges/i })).toBeVisible();
  });

  test("challenges browse is reachable", async ({ page }) => {
    await page.goto("/challenges");
    await expect(
      page.getByRole("heading", { name: "Challenges", exact: true }),
    ).toBeVisible();
  });

  test("login page has email form", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
  });

  test("portal redirects unauthenticated users", async ({ page }) => {
    await page.goto("/app");
    await expect(page).toHaveURL(/\/login/);
  });
});
