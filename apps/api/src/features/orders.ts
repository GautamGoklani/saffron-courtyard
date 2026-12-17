import { env, waitUntil } from "cloudflare:workers";
import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import {
  and,
  desc,
  eq,
  getTableColumns,
  inArray,
  notInArray,
  or,
} from "drizzle-orm";
import { z } from "zod";
import { db } from "../../../../packages/database/repository";
import {
  closedMessage,
  defaults,
  isOpen,
} from "../../../../packages/shared";
import {
  addresses,
  configuration,
  customers,
  menu,
  orders,
} from "../../../../packages/database/schema";
import {
  address,
  cancelReasons,
  cancelledByCustomer,
  orderRequest,
  recentOrders,
  transitions,
  statuses,
} from "../../../../packages/shared/orders";
import { customer } from "./auth/customers";

async function owner(c: Context) {
  const user = await customer(c);
  if (!user)
    throw new HTTPException(401, { message: "Please sign in to continue." });
  return user.id;
}
// Orders placed before contact details were collected fall back to the profile.
type Person = { name: string; phone: string };
const contactOf = (order: typeof orders.$inferSelect, person: Person) =>
  order.contact ??
  (person.name ? { name: person.name, phone: person.phone } : null);
export const orderRoutes = new Hono();

export const addressBook = new Hono();
addressBook.get("/", async (c) => {
  const customerId = await owner(c);
  const rows = await db
    .select()
    .from(addresses)
    .where(eq(addresses.customerId, customerId))
    .orderBy(addresses.id);
  return c.json(rows.map((r) => ({ ...r.value, id: r.id })));
});
const missing = () =>
  new HTTPException(404, {
    message: "Address unavailable. Choose another address.",
  });
addressBook.post("/", async (c) => {
  const customerId = await owner(c);
  const { id, ...value } = address
    .extend({ id: z.uuid().optional() })
    .parse(await c.req.json());
  const [row] = id
    ? await db
        .update(addresses)
        .set({ value })
        .where(and(eq(addresses.customerId, customerId), eq(addresses.id, id)))
        .returning()
    : await db.insert(addresses).values({ customerId, value }).returning();
  if (!row) throw missing();
  return c.json({ ...row.value, id: row.id });
});
addressBook.post("/default", async (c) => {
  const customerId = await owner(c);
  const { id } = z.object({ id: z.uuid() }).parse(await c.req.json());
  const [row] = await db
    .select({ id: addresses.id })
    .from(addresses)
    .where(and(eq(addresses.customerId, customerId), eq(addresses.id, id)));
  if (!row) throw missing();
  await db
    .update(customers)
    .set({ defaultAddress: id })
    .where(eq(customers.id, customerId));
  return c.json(true);
});
addressBook.post("/remove", async (c) => {
  const customerId = await owner(c);
  const { id } = z.object({ id: z.uuid() }).parse(await c.req.json());
  const [row] = await db
    .delete(addresses)
    .where(and(eq(addresses.customerId, customerId), eq(addresses.id, id)))
    .returning({ id: addresses.id });
  if (!row) throw missing();
  return c.json(true);
});

// Sends invalidations only. Order details always require a fresh
// authenticated request.
const refresh = (customerId: string) =>
  waitUntil(
    env.FEEDS.getByName(customerId)
      .refresh()
      // The change is saved; open pages also poll.
      .catch((e: Error) => console.error("Live update failed:", e.message)),
  );
orderRoutes.get("/events", async (c) => {
  if (c.req.header("Upgrade") !== "websocket")
    throw new HTTPException(426, { message: "Connect with a WebSocket." });
  // Browsers do not apply same-origin rules to sockets.
  const origin = c.req.header("Origin");
  if (origin !== new URL(c.req.url).origin && origin !== env.WEB_ORIGIN)
    throw new HTTPException(403, { message: "Invalid request" });
  return env.FEEDS.getByName(await owner(c)).fetch(c.req.raw);
});
orderRoutes.get("/", async (c) =>
  c.json(
    await db
      .select()
      .from(orders)
      .where(eq(orders.customerId, await owner(c)))
      .orderBy(desc(orders.created))
      .limit(50),
  ),
);
orderRoutes.post("/", async (c) => {
  const customerId = await owner(c);
  const request = orderRequest.parse(await c.req.json());
  const { items: requested, id } = request;
  const addressId =
    request.method === "delivery" ? request.addressId : undefined;
  const order = await db.transaction(async (tx) => {
    // Share the menu editor's lock so a change cannot race checkout.
    const [config] = await tx
      .select()
      .from(configuration)
      .where(eq(configuration.id, 1))
      .for("update");
    const [previous] = await tx.select().from(orders).where(eq(orders.id, id));
    if (previous) {
      if (
        previous.customerId === customerId &&
        previous.destination?.id === addressId &&
        previous.items.length === requested.length &&
        previous.items.every(
          (i, n) =>
            i.id === requested[n].id &&
            i.quantity === requested[n].quantity &&
            i.price === requested[n].price,
        )
      )
        return previous;
      throw new HTTPException(409, {
        message: "Order reference in use. Review your cart.",
      });
    }
    const settings = { ...defaults, ...config.value };
    if (!isOpen(settings))
      throw new HTTPException(409, { message: closedMessage(settings) });
    let destination: typeof orders.$inferSelect.destination = null;
    if (addressId) {
      const [saved] = await tx
        .select()
        .from(addresses)
        .where(
          and(
            eq(addresses.id, addressId),
            eq(addresses.customerId, customerId),
          ),
        )
        .for("share");
      if (!saved) throw missing();
      // Addresses saved before the delivery area was enforced.
      address.parse(saved.value);
      destination = { ...saved.value, id: saved.id };
    }
    const dishes = await tx.select().from(menu);
    const items = requested.map((line) => {
      const dish = dishes.find((d) => d.id === line.id)?.value;
      if (!dish?.available || dish.price !== line.price)
        throw new HTTPException(409, {
          message: "The menu changed. Review your cart before ordering.",
        });
      return {
        id: dish.id,
        name: dish.name,
        price: dish.price,
        quantity: line.quantity,
      };
    });
    const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const contact =
      request.method === "pickup"
        ? request.contact
        : { name: destination!.recipient, phone: destination!.phone };
    if (request.method === "pickup")
      // Remember the details for guests who have not filled in a phone yet.
      await tx
        .update(customers)
        .set({ phone: request.contact.phone })
        .where(and(eq(customers.id, customerId), eq(customers.phone, "")));
    const [saved] = await tx
      .insert(orders)
      .values({
        id,
        customerId,
        items,
        total,
        destination,
        contact,
        due: new Date(Date.now() + settings.prep[request.method] * 60000),
      })
      .returning();
    return saved;
  });
  refresh(customerId);
  return c.json(order);
});
orderRoutes.post("/cancel", async (c) => {
  const customerId = await owner(c);
  const { id } = z.object({ id: z.uuid() }).parse(await c.req.json());
  const [updated] = await db
    .update(orders)
    .set({
      status: "Cancelled",
      updated: new Date(),
      note: cancelledByCustomer,
    })
    .where(
      and(
        eq(orders.customerId, customerId),
        eq(orders.id, id),
        eq(orders.status, "Received"),
      ),
    )
    .returning();
  if (!updated)
    throw new HTTPException(409, {
      message: "This order can no longer be cancelled.",
    });
  refresh(customerId);
  return c.json(updated);
});
export const staffOrders = new Hono();
// The queue polls this, so it must stay cheap however long the history grows.
const finished = ["Collected", "Delivered", "Cancelled"] as const;
staffOrders.get("/", async (c) => {
  const recent = db
    .select({ id: orders.id })
    .from(orders)
    .where(inArray(orders.status, [...finished]))
    .orderBy(desc(orders.created))
    .limit(recentOrders);
  const rows = await db
    .select({
      order: getTableColumns(orders),
      email: customers.email,
      name: customers.name,
      phone: customers.phone,
    })
    .from(orders)
    .innerJoin(customers, eq(customers.id, orders.customerId))
    .where(
      or(
        notInArray(orders.status, [...finished]),
        inArray(orders.id, recent),
      ),
    )
    .orderBy(desc(orders.created));
  return c.json(
    rows.map(({ order, email, ...person }) => ({
      ...order,
      email,
      contact: contactOf(order, person),
    })),
  );
});
staffOrders.post("/", (c) => advance(c));
orderRoutes.get("/demo", async (c) => {
  const user = await customer(c);
  if (!user?.demo) return c.json([]);
  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.customerId, user.id))
    .orderBy(desc(orders.created));
  return c.json(
    rows.map((o) => ({
      ...o,
      email: user.email,
      contact: contactOf(o, user),
    })),
  );
});
orderRoutes.post("/demo", async (c) => {
  const user = await customer(c);
  if (!user?.demo)
    throw new HTTPException(403, {
      message: "Start a demo customer session first.",
    });
  return advance(c, user.id);
});
async function advance(c: Context, demoOwner?: string) {
  const { id, from, status, note } = z
    .object({
      id: z.uuid(),
      from: z.enum(statuses),
      status: z.enum(statuses),
      note: z.enum(cancelReasons).optional(),
    })
    .parse(await c.req.json());
  const authorized = and(
    eq(orders.id, id),
    eq(orders.status, from),
    demoOwner ? eq(orders.customerId, demoOwner) : undefined,
  );
  const [current] = await db.select().from(orders).where(authorized);
  if (!current)
    throw new HTTPException(409, {
      message: "Order unavailable or already updated.",
    });
  if (!transitions(current).includes(status))
    throw new HTTPException(400, { message: "Invalid order status." });
  const [updated] = await db
    .update(orders)
    .set({
      status,
      updated: new Date(),
      note: status === "Cancelled" ? (note ?? "") : "",
    })
    .where(authorized)
    .returning();
  if (!updated)
    throw new HTTPException(409, {
      message:
        "Another staff member updated this order. Check its latest status.",
    });
  refresh(updated.customerId);
  return c.json(updated);
}
