import { test, expect } from "@playwright/test";

test("dish page, customer pickup, staff queue and order privacy", async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(120000);
  const email = crypto.randomUUID() + "@example.test",
    password = crypto.randomUUID();
  const headers = { "X-Courtyard": "web" };
  expect(
    (await request.post("/api/orders", { headers, data: {} })).status(),
  ).toBe(401);
  expect((await request.get("/api/admin/orders")).status()).toBe(401);
  await page.goto("/menu");
  await page.getByRole("link", { name: /Butter Chicken/ }).click();
  await expect(page).toHaveURL(/menu\/.+/);
  await page.getByLabel("Increase quantity").click();
  await page.getByRole("button", { name: /Add to cart/ }).click();
  await page.getByRole("link", { name: "View cart" }).click();
  await page.reload();
  await page.getByText("New here? Create account").click();
  await page.getByLabel("Full name").fill("Pickup Sample");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  const submit = page.getByRole("button", { name: /Place pickup order/ });
  await expect(submit).toContainText("1,090");
  await expect(page.getByLabel("Name for pickup")).toHaveValue("Pickup Sample");
  await page.getByLabel("Mobile number").fill("9000000002");
  const sent = page.waitForRequest(
    (r) => r.method() === "POST" && r.url().endsWith("/api/orders"),
  );
  await submit.click();
  const data = (await sent).postDataJSON();
  await expect(page.getByText(/2 × Butter Chicken/)).toBeVisible();
  expect(
    (await page.request.post("/api/orders", { headers, data })).ok(),
  ).toBeTruthy();
  expect(
    (
      await page.request.post("/api/orders", {
        headers,
        data: {
          ...data,
          id: crypto.randomUUID(),
          items: [{ ...data.items[0], price: 1 }],
        },
      })
    ).status(),
  ).toBe(409);
  expect((await page.request.get("/api/orders")).ok()).toBeTruthy();
  expect(await (await page.request.get("/api/orders")).json()).toHaveLength(1);
  const other = await browser.newPage();
  try {
    const origin = new URL(page.url()).origin;
    const otherEmail = crypto.randomUUID() + "@example.test";
    expect(
      (
        await other.request.post(origin + "/api/account/register", {
          headers,
          data: {
            email: otherEmail,
            key: "ab".repeat(32),
            name: "Other Sample",
          },
        })
      ).ok(),
    ).toBeTruthy();
    expect(
      await (await other.request.get(origin + "/api/orders")).json(),
    ).toEqual([]);
    expect(
      (
        await other.request.post(origin + "/api/orders", {
          headers,
          data: { ...data, id: crypto.randomUUID() },
        })
      ).ok(),
    ).toBeTruthy();
    if (process.env.ADMIN_PASSWORD) {
      await other.goto(origin + "/admin");
      await other.getByLabel("Admin password").fill(process.env.ADMIN_PASSWORD);
      await other.getByRole("button", { name: "Sign in" }).click();
      await other.getByRole("button", { name: /^Orders/ }).click();
      await expect(other.getByText(otherEmail)).toBeVisible();
      await other.getByLabel("Search orders").fill(email);
      await expect(other.getByText("9000000002")).toBeVisible();
      await other.getByRole("button", { name: "Start preparing" }).click();
      await other.getByRole("button", { name: "Mark ready" }).click();
      await expect(page.getByText("Ready", { exact: true })).toBeVisible({
        timeout: 15000,
      });
      expect(
        (await (await other.request.get(origin + "/api/orders")).json())[0]
          .status,
      ).toBe("Received");
      await other.getByRole("button", { name: "Mark collected" }).click();
      await expect(other.getByText("No orders match this view.")).toBeVisible();
    }
  } finally {
    await other.close();
  }
  await page.getByText("Sign out").click();
  await expect(page.getByLabel("Email address")).toBeVisible();
  expect((await page.request.get("/api/orders")).status()).toBe(401);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText(/2 × Butter Chicken/)).toBeVisible();
});

test("custom pickers and gallery dismiss outside", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("button", { name: "Date", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.mouse.click(2, 2);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Party size").click();
  await page.getByRole("option", { name: "4 guests" }).click();
  await expect(page.getByLabel("Party size")).toContainText("4 guests");
  await page.goto("/gallery");
  await page.locator(".mosaic button").first().click();
  await page.mouse.click(2, 2);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/admin");
  await page.getByText("Explore demo dashboard").click();
  for (const tab of ["Bookings", "Orders", "Calendar", "Menu", "Settings"]) {
    await page.locator(".staffTabs button").filter({ hasText: tab }).click();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      tab,
    ).toBeLessThanOrEqual(375);
  }
});

test("staff menu edits reach open menus, dish pages and carts", async ({
  page,
  browser,
}) => {
  test.skip(!process.env.ADMIN_PASSWORD, "Needs staff login");
  test.setTimeout(120000);
  await page.goto("/admin");
  await page.getByLabel("Admin password").fill(process.env.ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const guest = await browser.newPage({
    viewport: { width: 375, height: 800 },
  });
  try {
    await guest.goto(new URL("/menu", page.url()).href);
    const name = "Test kulcha " + Date.now();
    await page.getByText("Add dish").click();
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Description").fill("Freshly baked");
    await page.getByRole("button", { name: "Category" }).click();
    await page.getByRole("option", { name: "Breads" }).click();
    await page.getByText("Save dish").click();
    const row = page.locator(".menuRow").filter({ hasText: name });
    await expect(row).toContainText("Breads");
    const card = guest.locator(".dishOpen").filter({ hasText: name });
    await expect(card).toBeVisible({ timeout: 16000 });
    await card.click();
    const reprice = async (price: string) => {
      await row.getByText("Edit").click();
      await page.locator('input[name="price"]').fill(price);
      await page.getByText("Save dish").click();
      await expect(row).toContainText(price);
    };
    await reprice("190");
    await expect(guest.locator(".price")).toContainText("190", {
      timeout: 16000,
    });
    await guest.getByRole("button", { name: /Add to cart/ }).click();
    await guest.getByRole("link", { name: "View cart" }).click();
    await reprice("210");
    await guest.getByText(/Accept new price/).click({ timeout: 16000 });
    await expect(guest.locator(".receipt")).toContainText("210");
    await row.getByText("Hide", { exact: true }).click();
    await expect(
      guest.getByText("Unavailable dish", { exact: true }),
    ).toBeVisible({ timeout: 16000 });
    await row.getByText("Remove").click();
    await page.getByRole("dialog").getByText("Confirm").click();
    await expect(row).toHaveCount(0);
  } finally {
    await guest.close();
  }
});

test("demo customer can try both sides of pickup without staff access", async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/account");
  await page.getByText("Try as demo customer").click();
  await page.getByText("Browse menu").click();
  await page.getByRole("link", { name: /Butter Chicken/ }).click();
  await page.getByRole("button", { name: /Add to cart/ }).click();
  await page.getByRole("link", { name: "View cart" }).click();
  await page.getByRole("button", { name: /Place pickup order/ }).click();
  await expect(page.getByText("Order placed", { exact: true })).toBeVisible();
  const [order] = await (await page.request.get("/api/orders")).json();
  expect((await page.request.get("/api/admin/orders")).status()).toBe(401);
  const headers = { "X-Courtyard": "web" };
  await request.post("/api/account/demo", { headers, data: {} });
  const otherOrders = await (await request.get("/api/orders/demo")).json();
  expect(otherOrders).toHaveLength(3);
  expect(otherOrders.map((o: { id: string }) => o.id)).not.toContain(order.id);
  expect(
    (
      await request.post("/api/orders/demo", {
        headers,
        data: { id: order.id, from: "Received", status: "Preparing" },
      })
    ).status(),
  ).toBe(409);
  await page.getByText("Open demo queue").click();
  const ticket = page
    .locator(".tickets > div")
    .filter({ hasText: order.id.slice(0, 8) });
  await ticket.getByText("Start preparing").click();
  await ticket.getByText("Mark ready").click();
  await expect(ticket.getByText("Mark collected")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await page.getByText("Back to account").click();
  await expect(
    page
      .locator(".customerArea .tickets > div")
      .filter({ hasText: order.id.slice(0, 8) })
      .locator(".status"),
  ).toHaveText("Ready");
  await page.getByText("Sign out").click();
  await page.getByRole("button", { name: "Leave demo" }).click();
  await page.getByText("Try as demo customer").click();
  await expect(page.locator(".tickets>div")).toHaveCount(3);
  await expect(page.getByText("#" + order.id.slice(0, 8))).toHaveCount(0);
});
