import { test, expect } from "@playwright/test";
test("guest filters menu and browses demo", async ({ page }) => {
  await page.goto("/menu");
  await page.getByLabel("Vegetarian only").check();
  await expect(page.getByText("Achari Paneer Tikka")).toBeVisible();
  await expect(page.getByText("Butter Chicken", { exact: true })).toHaveCount(
    0,
  );
  await page.getByText("Staff & demo", { exact: false }).click();
  await page.getByText("Explore demo dashboard").click();
  await expect(page.getByText("Asha Rao · 4 guests")).toBeVisible();
});
test("admin data requires authentication", async ({ request }) => {
  expect((await request.get("/api/admin/state")).status()).toBe(401);
});
test("demo calendar, CSV and settings stay isolated", async ({ page }) => {
  await page.goto("/admin");
  await page.getByText("Explore demo dashboard").click();
  await page.getByRole("button", { name: "Calendar" }).click();
  await page.getByRole("button", { name: "Next month" }).click();
  await page.getByRole("button", { name: "Previous month" }).click();
  const download = page.waitForEvent("download");
  await page.getByText("Export CSV").click();
  expect((await download).suggestedFilename()).toBe("reservations.csv");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("Seats per sitting").fill("10");
  await page.getByText("Save settings").click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  // Demo mode and the open tab survive a reload. Demo changes do not.
  await page.reload();
  await expect(page.getByLabel("Seats per sitting")).toHaveValue("24");
});
test("mobile public pages fit a small viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const route of [
    "/",
    "/menu",
    "/about",
    "/gallery",
    "/contact",
    "/reserve",
    "/admin",
  ]) {
    await page.goto(route);
    await expect(page.locator("main")).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      route,
    ).toBeLessThanOrEqual(375);
  }
});
