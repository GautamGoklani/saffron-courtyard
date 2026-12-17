import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Hono, type Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import { and, eq, gt, inArray, like, lt, or, desc, getTableColumns } from "drizzle-orm";
import { z } from "zod";
import { db } from "../../../../../packages/database/repository";
import { fullName, mobile } from "../../../../../packages/shared";
import { limit } from "../../limits";
import { seedDemo } from "./seed";
import {
  customers,
  sessions,
  guestBookings,
  bookings,
} from "../../../../../packages/database/schema";

const cookie = "courtyard_guest";
const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const digest = (c: Context) => hash(getCookie(c, cookie) || "");
const demoDomain = "@demo.courtyard.test";
const credentials = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .max(254)
    .refine(
      (email) => !email.endsWith(demoDomain),
      "Use a different email address.",
    ),
  // Stretched from the password in the browser: see web services/password.ts.
  key: z
    .string()
    .regex(/^[0-9a-f]{64}$/, "Reload the page and try again."),
});
const phone = z.union([z.literal(""), mobile], "Enter a 10-digit mobile number.");
const registration = credentials.extend({
  name: fullName,
  phone: phone.default(""),
});
// The key already carries the slow stretch, so one fast keyed hash is enough.
const seal = (key: string, salt: string) =>
  createHmac("sha256", salt).update(key).digest();
export async function customer(c: Context) {
  if (!getCookie(c, cookie)) return null;
  const [user] = await db
    .select({
      id: customers.id,
      email: customers.email,
      name: customers.name,
      phone: customers.phone,
      saved: customers.saved,
      defaultAddress: customers.defaultAddress,
    })
    .from(sessions)
    .innerJoin(customers, eq(customers.id, sessions.customerId))
    .where(
      and(eq(sessions.digest, digest(c)), gt(sessions.expires, new Date())),
    );
  return user ? { ...user, demo: user.email.endsWith(demoDomain) } : null;
}
export const accounts = new Hono();
accounts.get("/", async (c) => c.json(await customer(c)));
async function signedIn(c: Context) {
  const user = await customer(c);
  if (!user) throw new HTTPException(401, { message: "Sign in to continue." });
  return user;
}
accounts.get("/bookings", async (c) => {
  const user = await signedIn(c);
  return c.json(
    await db
      .select(getTableColumns(bookings))
      .from(guestBookings)
      .innerJoin(bookings, eq(bookings.id, guestBookings.bookingId))
      .where(eq(guestBookings.customerId, user.id))
      .orderBy(desc(bookings.date), desc(bookings.time))
      .limit(50),
  );
});
accounts.post("/profile", async (c) => {
  const user = await signedIn(c);
  const data = z
    .object({
      name: fullName,
      phone,
    })
    .parse(await c.req.json());
  await db.update(customers).set(data).where(eq(customers.id, user.id));
  return c.json({ ...user, ...data });
});
accounts.post("/saved", async (c) => {
  const user = await signedIn(c);
  const saved = z
    .array(z.uuid())
    .max(500)
    .parse(await c.req.json());
  await db.update(customers).set({ saved }).where(eq(customers.id, user.id));
  return c.json(saved);
});
// A booking's id is its private key, so whoever holds it may add it to an
// account. Bookings already in a registered account stay there.
accounts.post("/claim", async (c) => {
  const user = await signedIn(c);
  const ids = z
    .array(z.uuid())
    .max(50)
    .parse(await c.req.json());
  if (!ids.length) return c.json(0);
  const known = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(inArray(bookings.id, ids));
  if (!known.length) return c.json(0);
  const rows = await db
    .insert(guestBookings)
    .values(known.map(({ id }) => ({ bookingId: id, customerId: user.id })))
    .onConflictDoUpdate({
      target: guestBookings.bookingId,
      set: { customerId: user.id },
      setWhere: inArray(
        guestBookings.customerId,
        db
          .select({ id: customers.id })
          .from(customers)
          .where(like(customers.email, "%" + demoDomain)),
      ),
    })
    .returning();
  return c.json(rows.length);
});
const throttle = (c: Context) => limit(c, "account", 24);
type Profile = {
  id: string;
  email: string;
  name: string;
  phone: string;
  saved: string[];
  defaultAddress: string | null;
};
async function start(c: Context, user: Profile) {
  const token = randomBytes(32).toString("hex");
  const maxAge = 7 * 86400;
  // Clear expired sessions and the one this browser is replacing.
  await db
    .delete(sessions)
    .where(
      or(lt(sessions.expires, new Date()), eq(sessions.digest, digest(c))),
    );
  await db.insert(sessions).values({
    digest: hash(token),
    customerId: user.id,
    expires: new Date(Date.now() + maxAge * 1000),
  });
  setCookie(c, cookie, token, {
    path: "/api",
    sameSite: "Lax",
    httpOnly: true,
    secure: c.req.url.startsWith("https:"),
    maxAge,
  });
  const { id, email, name, phone, saved, defaultAddress } = user;
  const demo = email.endsWith(demoDomain);
  return c.json({ id, email, demo, name, phone, saved, defaultAddress });
}
accounts.post("/demo", async (c) => {
  await throttle(c);
  return start(
    c,
    await seedDemo("guest-" + randomBytes(6).toString("hex") + demoDomain),
  );
});
accounts.post("/register", async (c) => {
  const { key, ...profile } = registration.parse(await c.req.json());
  await throttle(c);
  const salt = randomBytes(16).toString("hex");
  const [user] = await db
    .insert(customers)
    .values({
      ...profile,
      passwordHash: ["v2", salt, seal(key, salt).toString("hex")].join(":"),
    })
    .onConflictDoNothing()
    .returning();
  if (!user)
    throw new HTTPException(409, {
      message: "Account already exists. Please sign in.",
    });
  return start(c, user);
});
accounts.post("/login", async (c) => {
  const { email, key } = credentials.parse(await c.req.json());
  await throttle(c);
  const [user] = await db
    .select()
    .from(customers)
    .where(eq(customers.email, email));
  const [version, salt = "", stored = ""] =
    user?.passwordHash.split(":") ?? [];
  const expected = Buffer.from(stored, "hex");
  const candidate = seal(key, salt);
  if (
    version !== "v2" ||
    expected.length !== candidate.length ||
    !timingSafeEqual(candidate, expected)
  )
    throw new HTTPException(401, { message: "Incorrect email or password." });
  return start(c, user);
});
accounts.post("/logout", async (c) => {
  await db.delete(sessions).where(eq(sessions.digest, digest(c)));
  deleteCookie(c, cookie, { path: "/api" });
  return c.json(null);
});
