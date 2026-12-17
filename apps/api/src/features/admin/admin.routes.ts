import { staffOrders } from "../orders";
import { staffPhotos } from "../photos";
import { transact } from "../../../../../packages/database/repository";
import { Hono } from "hono";
import { z } from "zod";
import { status } from "../../../../../packages/shared";
import { bookForGuest, setStatus } from "../reservations/reservations.service";
import { saveDish, removeDish } from "../menu/menu.service";
import { updateSettings } from "../settings/settings.service";
import { check } from "../auth/auth.service";
export const admin = new Hono();
admin.use("*", async (c, next) => {
  await check(c);
  await next();
});
admin.route("/orders", staffOrders);
admin.route("/photos", staffPhotos);
admin.post("/booking", async (c) =>
  c.json(await bookForGuest(await c.req.json()), 201),
);
admin.get("/state", async (c) => c.json(await transact((s) => s)));
admin.post("/dish", async (c) => {
  await saveDish(await c.req.json());
  return c.json(true);
});
admin.post("/remove", async (c) => {
  await removeDish(z.object({ id: z.uuid() }).parse(await c.req.json()).id);
  return c.json(true);
});
admin.post("/settings", async (c) => {
  await updateSettings(await c.req.json());
  return c.json(true);
});
admin.post("/status", async (c) => {
  const data = z.object({ id: z.uuid(), status }).parse(await c.req.json());
  await setStatus(data.id, data.status);
  return c.json(true);
});
