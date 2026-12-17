import { AsyncLocalStorage } from "node:async_hooks";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, gte, or } from "drizzle-orm";
import { menu, configuration, bookings, guestBookings } from "./schema";
import { bookingHistory, day, defaults, type State } from "../shared";
// Hyperdrive needs prepared statements, so do not turn them off. Closing idle
// connections lets the Api object sleep.
export const connect = (url: string) =>
  postgres(url, { fetch_types: false, max: 5, idle_timeout: 20 });
export const openDatabase = (url: string) => drizzle(connect(url));
export type Database = ReturnType<typeof openDatabase>;
const current = new AsyncLocalStorage<Database>();
/**
 * The database of the object handling this request. Workers ties a connection
 * to the object that opened it, so it cannot live in a module.
 */
export const db = new Proxy({} as Database, {
  get(_, key) {
    const database = current.getStore();
    if (!database) throw Error("Use the database inside withDatabase.");
    const value = Reflect.get(database, key);
    return typeof value === "function" ? value.bind(database) : value;
  },
});
export const withDatabase = <T>(database: Database, run: () => T) =>
  current.run(database, run);
export async function readSettings() {
  const [config] = await db
    .select()
    .from(configuration)
    .where(eq(configuration.id, 1));
  if (!config) throw Error("Run db:migrate");
  return { ...defaults, ...config.value };
}
export async function readMenu() {
  return (await db.select().from(menu).orderBy(menu.position)).map(
    (row) => row.value,
  );
}
export async function transact<T>(
  fn: (state: State) => T,
  write = false,
  date?: string,
  id?: string,
  customerId?: string,
) {
  return db.transaction(async (tx) => {
    // Serialize writes on the restaurant configuration before reading capacity.
    const query = tx
      .select()
      .from(configuration)
      .where(eq(configuration.id, 1));
    const [config] = await (write ? query.for("update") : query);
    if (!config) throw Error("Run db:migrate");
    const state: State = {
      settings: { ...defaults, ...config.value },
      menu:
        date || id
          ? []
          : (await tx.select().from(menu).orderBy(menu.position)).map(
              (r) => r.value,
            ),
      bookings: await tx
        .select()
        .from(bookings)
        .where(
          // Without a booking or date, load only what staff can act on. Reading
          // the whole history would grow without limit.
          or(
            id || date
              ? undefined
              : or(
                  eq(bookings.status, "Confirmed"),
                  gte(bookings.date, day(-bookingHistory)),
                ),
            id ? eq(bookings.id, id) : undefined,
            date ? eq(bookings.date, date) : undefined,
          ),
        ),
    };
    if (!write) return fn(state);
    const old = structuredClone(state);
    const result = fn(state);
    const changed = (a: unknown, b: unknown) =>
      JSON.stringify(a) !== JSON.stringify(b);
    if (changed(old.settings, state.settings))
      await tx
        .update(configuration)
        .set({ value: state.settings })
        .where(eq(configuration.id, 1));
    if (changed(old.menu, state.menu)) {
      await tx.delete(menu);
      if (state.menu.length)
        await tx.insert(menu).values(
          state.menu.map((value, position) => ({
            id: value.id,
            value,
            position,
          })),
        );
    }
    const known = new Map(old.bookings.map((b) => [b.id, b]));
    for (const b of state.bookings) {
      if (!known.has(b.id)) {
        await tx.insert(bookings).values(b);
        if (customerId)
          await tx
            .insert(guestBookings)
            .values({ bookingId: b.id, customerId });
      } else if (changed(known.get(b.id), b))
        await tx
          .update(bookings)
          .set({
            status: b.status,
            date: b.date,
            time: b.time,
            guests: b.guests,
          })
          .where(eq(bookings.id, b.id));
    }
    return result;
  });
}
