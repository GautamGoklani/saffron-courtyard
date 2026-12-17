import { test, expect, type Page } from "@playwright/test";
import { day, dishes } from "../packages/shared/index.ts";
const headers = { "X-Courtyard": "web" };
const account = () => ({
  name: "Flow Sample",
  email: crypto.randomUUID() + "@example.test",
  password: crypto.randomUUID(),
});
async function staff(page: Page) {
  await page.goto("/admin");
  await page.getByLabel("Admin password").fill(process.env.ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Staff workspace")).toBeVisible();
}
test("menu filters, scroll and titles survive opening a dish", async ({
  page,
}) => {
  await page.goto("/menu");
  await page.getByRole("button", { name: "Starters" }).click();
  await page.getByLabel("Search dishes").fill("paneer");
  await page.locator(".dishOpen").first().click();
  await expect(page).toHaveTitle(/^Achari Paneer Tikka/);
  await page.goBack();
  await expect(page.getByLabel("Search dishes")).toHaveValue("paneer");
  await expect(page.locator(".dish")).toHaveCount(1);
  await page.locator(".dishOpen").first().click();
  await expect(page).toHaveTitle(/^Achari Paneer Tikka/);
  await page.getByText("Back to menu").click();
  await expect(page.locator(".dish")).toHaveCount(1);
  await page.goto("/menu");
  await page.locator(".dishOpen").last().scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  await page.locator(".dishOpen").last().click();
  await expect(page).toHaveURL(/menu\/.+/);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.goBack();
  await expect
    .poll(() => page.evaluate(() => scrollY))
    .toBeGreaterThan(before - 80);
  await page.goto("/nowhere");
  await expect(page).toHaveTitle(/^Page not found/);
});
test("cards add without leaving the menu and delivery is remembered", async ({
  page,
}) => {
  await page.goto("/menu");
  await page.getByRole("button", { name: "Add Dal Makhani to cart" }).click();
  await expect(page).toHaveURL(/\/menu$/);
  await expect(page.getByText("1 in cart")).toBeVisible();
  await page.getByRole("button", { name: "View cart" }).click();
  await page.getByRole("button", { name: "Delivery", exact: true }).click();
  await page.getByText("Add more dishes").click();
  await page.getByLabel(/^Cart, 1/).click();
  await expect(
    page.getByRole("button", { name: "Delivery", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByText("Try as demo customer").click();
  await expect(page.getByRole("button", { name: "Selected" })).toBeVisible();
  await expect(page.locator(".address.selected")).toContainText("Home");
  await expect(
    page.getByRole("button", { name: /Place delivery order/ }),
  ).toBeEnabled();
});
test("signed-out saves and bookings move into a new account", async ({
  page,
}) => {
  const user = account();
  await page.goto("/menu");
  await page.getByRole("button", { name: "Save Dal Makhani" }).click();
  await page.goto("/reserve?date=" + day(40));
  await expect(page.getByText("Choose a sitting above")).toBeVisible();
  await page.getByRole("button", { name: "12 pm" }).click();
  await page.getByLabel("Name", { exact: true }).fill(user.name);
  await page.getByLabel("Email").fill(user.email);
  await page.getByRole("button", { name: "Confirm reservation" }).click();
  await page.getByText("Sign in to keep this in your account").click();
  await page.getByText("New here? Create account").click();
  await page.getByLabel("Full name").fill(user.name);
  await page.getByLabel("Email address").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByText("Hello, Flow")).toBeVisible();
  await expect(page.getByLabel("Saved dishes, 1")).toBeVisible();
  // Change it, refuse a duplicate, then cancel.
  await page.getByText("Manage booking").click();
  await page.getByRole("button", { name: "Change booking" }).click();
  await page.getByRole("button", { name: "7:30 pm" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator(".when")).toContainText("7:30 pm");
  const again = await page.request.post("/api/bookings", {
    headers,
    data: {
      date: day(40),
      time: "19:30",
      guests: 2,
      name: user.name,
      email: user.email.toUpperCase(),
    },
  });
  expect(again.status()).toBe(409);
  await page.getByRole("button", { name: "Cancel reservation" }).click();
  await page.getByRole("dialog").getByText("Confirm").click();
  await expect(page.getByText("Reservation · Cancelled")).toBeVisible();
});
test("a registered account's bookings cannot be claimed by someone else", async ({
  playwright,
  baseURL,
}) => {
  const people = await Promise.all(
    [0, 1].map(() => playwright.request.newContext({ baseURL })),
  );
  try {
    for (const p of people)
      await p.post("/api/account/register", {
        headers,
        data: { ...account(), key: "cd".repeat(32) },
      });
    const booking = await (
      await people[0].post("/api/bookings", {
        headers,
        data: {
          date: day(41),
          time: "12:00",
          guests: 2,
          name: "Owner Sample",
          email: "owner@example.test",
        },
      })
    ).json();
    const claim = await people[1].post("/api/account/claim", {
      headers,
      data: [booking.id],
    });
    expect(await claim.json()).toBe(0);
    expect(
      await (await people[1].get("/api/account/bookings")).json(),
    ).toHaveLength(0);
    await people[0].post("/api/bookings/" + booking.id + "/cancel", {
      headers,
    });
  } finally {
    for (const p of people) await p.dispose();
  }
});
test("delivery stays in Jaipur and errors read naturally", async ({
  request,
}) => {
  await request.post("/api/account/demo", { headers, data: {} });
  const far = await request.post("/api/addresses", {
    headers,
    data: {
      label: "Far",
      recipient: "Guest Sample",
      phone: "9000000001",
      street: "1 Sample Road",
      area: "Connaught Place",
      pin: "110001",
    },
  });
  expect(far.status()).toBe(400);
  expect((await far.json()).error).toContain("Jaipur only");
  const blank = await request.post("/api/account/profile", {
    headers,
    data: { name: "A", phone: "" },
  });
  expect((await blank.json()).error).toBe(
    "Enter a name of at least 2 characters.",
  );
});
test("bad booking links offer a way forward", async ({ page }) => {
  await page.goto("/manage/" + crypto.randomUUID());
  await expect(page.getByText("Reservation not found")).toBeVisible();
  await expect(
    page.locator("main").getByRole("link", { name: "Reserve a table" }),
  ).toBeVisible();
});
test("staff bookings, photo upload, hours and expired sessions", async ({
  page,
  browser,
}) => {
  test.skip(!process.env.ADMIN_PASSWORD, "Needs staff login");
  test.setTimeout(90000);
  await staff(page);
  await page.getByRole("button", { name: "Add booking" }).click();
  const form = page.getByRole("form", { name: "Add booking" });
  await form.getByLabel("Guest name").fill("Walkin Sample");
  await form.getByRole("button", { name: "Booking date" }).click();
  // Arrow keys pick the next enabled day.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await form.getByRole("button", { name: "Sitting" }).click();
  await page.getByRole("option", { name: /^12 pm/ }).click();
  await form.getByLabel("Guests").fill("12");
  await form.getByRole("button", { name: "Save booking" }).click();
  const row = page.locator(".bookingRow").filter({ hasText: "Walkin Sample" });
  await expect(row).toContainText("12 guests");
  await expect(row.getByText("Complete", { exact: true })).toHaveCount(0);
  await row.getByText("Cancel", { exact: true }).click();
  await page.getByRole("dialog").getByText("Confirm").click();
  await expect(row).toHaveCount(0);

  await page.locator(".staffTabs button").filter({ hasText: "Menu" }).click();
  const dish = page.locator(".menuRow").filter({ hasText: "Garlic Naan" });
  await dish.getByText("Edit").click();
  await page
    .getByLabel("Upload a photo")
    .setInputFiles("apps/web/public/icon-192.png");
  await page.getByRole("button", { name: "Uploaded photo" }).waitFor();
  await page.getByText("Save dish").click();
  await expect(dish.locator("img")).toHaveAttribute("src", /^\/api\/photos\//);
  const guest = await browser.newPage();
  const image = await guest.request.get(
    new URL((await dish.locator("img").getAttribute("src"))!, page.url()).href,
  );
  expect(image.headers()["content-type"]).toBe("image/jpeg");
  const refused = await guest.request.post(
    new URL("/api/admin/photos", page.url()).href,
    { headers, data: Buffer.from("not an image") },
  );
  expect(refused.status()).toBe(401);
  const fake = await page.request.post("/api/admin/photos", {
    headers,
    data: Buffer.from("<svg onload=alert(1)>"),
  });
  expect(fake.status()).toBe(400);
  await page.request.post("/api/admin/dish", {
    headers,
    data: dishes.find((d) => d.name === "Garlic Naan"),
  });

  const { settings } = await (await page.request.get("/api/admin/state")).json();
  const save = (value: unknown) =>
    page.request.post("/api/admin/settings", { headers, data: value });
  try {
    expect((await save({ ...settings, closed: [day()] })).ok()).toBeTruthy();
    const demo = await guest.request.post(
      new URL("/api/account/demo", page.url()).href,
      { headers, data: {} },
    );
    expect(demo.ok()).toBeTruthy();
    const order = await guest.request.post(
      new URL("/api/orders", page.url()).href,
      {
        headers,
        data: {
          id: crypto.randomUUID(),
          method: "pickup",
          contact: { name: "Late Sample", phone: "9000000003" },
          items: [{ id: dishes[0].id, price: dishes[0].price, quantity: 1 }],
        },
      },
    );
    expect(order.status()).toBe(409);
    expect((await order.json()).error).toContain("kitchen is closed");
    await guest.goto(new URL("/reserve?date=" + day(), page.url()).href);
    await expect(guest.getByText("We’re closed on this date")).toBeVisible();
  } finally {
    await save(settings);
    await guest.close();
  }
  await page.locator(".staffTabs button").filter({ hasText: "Orders" }).click();
  await page.reload();
  await expect(page.getByText("Customer orders")).toBeVisible();
  await page.request.post("/api/logout", { headers, data: {} });
  await expect(page.getByLabel("Admin password")).toBeVisible({
    timeout: 12000,
  });
});
