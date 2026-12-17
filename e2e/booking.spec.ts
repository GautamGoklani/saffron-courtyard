import { test, expect } from "@playwright/test";
import { day } from "../packages/shared/index.ts";
test("concurrent parties cannot exceed a sitting capacity", async ({
  request,
}) => {
  const date = day(58);
  const headers = { "X-Courtyard": "web" };
  const data = {
    date,
    time: "19:30",
    guests: 8,
    name: "Test Party",
    email: "party@example.test",
  };
  const results = await Promise.all(
    Array.from({ length: 5 }, (_, i) =>
      request.post("/api/bookings", {
        headers,
        data: { ...data, email: i + data.email },
      }),
    ),
  );
  const successes = results.filter((r) => r.status() === 201);
  try {
    expect(successes).toHaveLength(3);
    expect(results.filter((r) => r.status() === 409)).toHaveLength(2);
    const times = await (await request.get("/api/slots?date=" + date)).json();
    expect(times.find((t: { time: string }) => t.time === data.time).left).toBe(
      0,
    );
  } finally {
    for (const response of successes) {
      const { id } = await response.json();
      expect(
        (
          await request.post("/api/bookings/" + id + "/cancel", { headers })
        ).ok(),
      ).toBe(true);
    }
  }
});
test("guest reserves, reloads and cancels", async ({ page }) => {
  await page.goto("/reserve");
  await page.getByRole("button", { name: "6 pm" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Aditi Demo");
  await page.getByLabel("Email").fill("aditi@example.test");
  await page.getByRole("button", { name: "Confirm reservation" }).click();
  await expect(page.getByText("Aditi Demo, table for 2")).toBeVisible();
  await page.reload();
  await page.getByText("Cancel reservation").click();
  await page.getByRole("dialog").getByText("Confirm").click();
  await expect(page.getByText("Reservation · Cancelled")).toBeVisible();
});
test("owner updates menu and signs out", async ({ page }) => {
  test.skip(
    !process.env.ADMIN_PASSWORD,
    "Set ADMIN_PASSWORD for the staff test",
  );
  await page.goto("/admin");
  await page.getByLabel("Admin password").fill(process.env.ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByText("Add dish").click();
  await page.getByLabel("Name", { exact: true }).fill("Test chaas");
  await page.getByLabel("Description").fill("Lightly spiced");
  await page.getByText("Save dish").click();
  const row = page.locator("article").filter({ hasText: "Test chaas" });
  await expect(row).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(row).toBeVisible();
  await row.getByText("Remove").click();
  await page.getByRole("dialog").getByText("Confirm").click();
  await expect(row).toHaveCount(0);
  await page.getByText("Sign out").click();
  await expect(page.getByLabel("Admin password")).toBeVisible();
});
