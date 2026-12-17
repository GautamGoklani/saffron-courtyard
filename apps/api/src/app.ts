import { accounts } from "./features/auth/customers";
import { orderRoutes, addressBook } from "./features/orders";
import { photoRoutes } from "./features/photos";
import { readSettings } from "../../../packages/database/repository";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { login, logout } from "./features/auth/auth.service";
import { visibleMenu } from "./features/menu/menu.service";
import { admin } from "./features/admin/admin.routes";
import { reservations } from "./features/reservations/reservations.routes";
export const app = new Hono().basePath("/api");
const small = bodyLimit({ maxSize: 32768 });
// Photo uploads set their own larger limit after the staff check.
app.use("*", (c, next) =>
  c.req.path === "/api/admin/photos" ? next() : small(c, next),
);
app.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  if (c.req.method !== "GET" && c.req.header("X-Courtyard") !== "web")
    throw new HTTPException(403, { message: "Invalid request" });
  await next();
});
app.onError((e, c) => {
  if (e instanceof HTTPException) return c.json({ error: e.message }, e.status);
  if (e instanceof z.ZodError)
    return c.json({ error: e.issues[0].message }, 400);
  if (e instanceof SyntaxError) return c.json({ error: "Invalid JSON" }, 400);
  console.error(e.message);
  return c.json(
    { error: "Service unavailable. Check the database connection." },
    503,
  );
});
app.get("/info", async (c) => {
  const { hours, closed, prep, categories } = await readSettings();
  return c.json({ hours, closed, prep, categories });
});
app.route("/photos", photoRoutes);
app.get("/menu", async (c) => c.json(await visibleMenu()));
app.route("/account", accounts);
app.route("/orders", orderRoutes);
app.route("/addresses", addressBook);
app.route("/", reservations);
app.route("/admin", admin);
app.post("/login", async (c) => {
  await login(c, (await c.req.json()).password);
  return c.json(true);
});
app.post("/logout", (c) => {
  logout(c);
  return c.json(true);
});
export default app;
