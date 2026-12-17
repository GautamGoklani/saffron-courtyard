import { env } from "cloudflare:workers";
import { customer } from "../auth/customers";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import {
  book,
  availability,
  cancelBooking,
  changeBooking,
  findBooking,
} from "./reservations.service";
export const reservations = new Hono();
reservations.get("/slots", async (c) =>
  c.json(
    await availability(
      z.iso.date().parse(c.req.query("date")),
      z.uuid().optional().parse(c.req.query("booking")),
    ),
  ),
);
reservations.post("/bookings", async (c) => {
  const body = await c.req.json();
  if (env.TURNSTILE_SECRET) {
    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: new URLSearchParams({
          secret: env.TURNSTILE_SECRET,
          response: body.token || "",
        }),
      },
    );
    if (!((await response.json()) as { success: boolean }).success)
      throw new HTTPException(403, { message: "Complete the spam check" });
  }
  return c.json(await book(body, (await customer(c))?.id), 201);
});
reservations.get("/bookings/:id", async (c) =>
  c.json(await findBooking(z.uuid().parse(c.req.param("id")))),
);
reservations.post("/bookings/:id/cancel", async (c) =>
  c.json(await cancelBooking(z.uuid().parse(c.req.param("id")))),
);
reservations.post("/bookings/:id/change", async (c) =>
  c.json(
    await changeBooking(
      z.uuid().parse(c.req.param("id")),
      await c.req.json(),
    ),
  ),
);
