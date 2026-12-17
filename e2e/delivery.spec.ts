import { test, expect } from "@playwright/test";
const headers = { "X-Courtyard": "web" };
test("guest account, saved addresses, delivery tracking and isolation", async ({
  page,
  request,
}) => {
  test.setTimeout(140000);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/account");
  await page.getByText("Try as demo customer").click();
  await expect(page.getByText("Live updates")).toBeVisible();
  await expect(page.locator(".tickets>div")).toHaveCount(3);
  await page.getByRole("button", { name: "Addresses" }).click();
  await expect(page.locator(".address")).toHaveCount(2);
  await page.getByText("Add address").click();
  for (const [name, value] of Object.entries({
    label: "Studio",
    recipient: "Guest Sample",
    phone: "9000000001",
    street: "45 Example Road",
    area: "Vaishali Nagar",
    pin: "302021",
  }))
    await page.locator('input[name="' + name + '"]').fill(value);
  await page.getByText("Save address").click();
  await expect(page.getByText("Studio · Guest Sample")).toBeVisible();
  await page.reload();
  await expect(page.locator(".address")).toHaveCount(3);
  await page.getByRole("button", { name: "Saved dishes" }).click();
  await expect(page.locator(".dishOpen")).toHaveCount(3);
  await page.locator(".dishOpen").first().click();
  await page.getByRole("button", { name: /Add to cart/ }).click();
  await page.getByRole("link", { name: "View cart" }).click();
  await page.getByRole("button", { name: "Delivery", exact: true }).click();
  const studio = page.locator(".address").filter({ hasText: "Guest Sample" });
  await studio.getByRole("button", { name: /Use address|Selected/ }).click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await page.getByRole("button", { name: /Place delivery order/ }).click();
  await expect(page.getByText("Order placed", { exact: true })).toBeVisible();
  const [o] = await (await page.request.get("/api/orders")).json();
  expect(o.destination.label).toBe("Studio");
  expect((await request.get("/api/addresses")).status()).toBe(401);
  await request.post("/api/account/demo", { headers, data: {} });
  expect(
    (
      await request.post("/api/addresses/remove", {
        headers,
        data: { id: o.destination.id },
      })
    ).status(),
  ).toBe(404);
  const data = {
    id: crypto.randomUUID(),
    items: o.items,
    method: "delivery",
    addressId: o.destination.id,
  };
  expect((await request.post("/api/orders", { headers, data })).status()).toBe(
    404,
  );
  expect(
    (
      await page.request.post("/api/orders", {
        headers,
        data: { ...data, addressId: undefined },
      })
    ).status(),
  ).toBe(400);
  await page.getByRole("button", { name: "Addresses" }).click();
  await studio.getByText("Remove").click();
  await page.getByRole("dialog").getByText("Confirm").click();
  await expect(studio).toHaveCount(0);
  await page.getByRole("button", { name: "Orders", exact: true }).click();
  const ticket = page
    .locator(".tickets>div")
    .filter({ hasText: o.id.slice(0, 8) });
  await expect(ticket).toContainText("45 Example Road");
  const move = (from: string, status: string) =>
    page.request.post("/api/orders/demo", {
      headers,
      data: { id: o.id, from, status },
    });
  for (const [from, status] of [
    ["Received", "Preparing"],
    ["Preparing", "Ready"],
    ["Ready", "Out for delivery"],
    ["Out for delivery", "Delivered"],
  ]) {
    if (from === "Ready")
      expect((await move(from, "Collected")).status()).toBe(400);
    expect((await move(from, status)).ok()).toBeTruthy();
    await expect(ticket.locator(".status")).toHaveText(status, {
      timeout: 4000,
    });
  }
  await ticket.getByText("Order again").click();
  await expect(
    page.getByRole("button", { name: "Delivery", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});
test("profile edits and signed-in table bookings", async ({ page }) => {
  await page.goto("/account");
  await page.getByText("Try as demo customer").click();
  await page.getByRole("button", { name: "Profile" }).click();
  await page.getByLabel("Full name").fill("Maya Sample");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Hello, Maya")).toBeVisible();
  await page.getByRole("button", { name: "Reservations" }).click();
  await page.getByText("Book a table").click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
    "Maya Sample",
  );
  await page.getByRole("button", { name: "6 pm" }).click();
  await page.getByRole("button", { name: "Confirm reservation" }).click();
  await page.getByText("My reservations").click();
  await page.getByText("Manage booking").click();
  await page.getByText("Cancel reservation").click();
  await page.getByRole("dialog").getByText("Confirm").click();
  await expect(page.getByText(/Reservation .* Cancelled/)).toBeVisible();
});
