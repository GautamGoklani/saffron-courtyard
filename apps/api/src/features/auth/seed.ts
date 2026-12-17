import { db } from "../../../../../packages/database/repository";
import {
  customers,
  menu,
  addresses,
  orders,
  bookings,
  guestBookings,
} from "../../../../../packages/database/schema";
import { day, dishes } from "../../../../../packages/shared";

/** Creates a ready-to-explore customer in as few statements as possible. */
export async function seedDemo(email: string) {
  return db.transaction(async (tx) => {
    const name = "Aarav Sharma",
      phone = "9000000000",
      customerId = crypto.randomUUID(),
      bookingId = crypto.randomUUID();
    const available = (await tx.select().from(menu).orderBy(menu.position))
      .map((r) => r.value)
      .filter((d) => d.available);
    const home = {
      label: "Home",
      recipient: name,
      phone,
      street: "12, Sample Apartments",
      area: "C-Scheme",
      pin: "302001",
    };
    const homeId = crypto.randomUUID();
    const customer = {
      id: customerId,
      email,
      name,
      phone,
      saved: available.slice(0, 3).map((d) => d.id),
      defaultAddress: homeId,
    };
    const sample = available.length >= 3 ? available : dishes;
    // Demo accounts are reachable only through their session.
    await tx.insert(customers).values({ ...customer, passwordHash: "demo" });
    await tx.insert(addresses).values([
      { id: homeId, customerId, value: home },
      {
        customerId,
        value: {
          ...home,
          label: "Work",
          street: "Studio 4, Example Plaza",
          area: "Malviya Nagar",
          pin: "302017",
        },
      },
    ]);
    await tx.insert(orders).values(
      (["Preparing", "Delivered", "Collected"] as const).map((status, i) => {
        const items = [sample[i], sample[(i + 1) % sample.length]].map(
          ({ id, name, price }, j) => ({ id, name, price, quantity: j + 1 }),
        );
        const created = new Date(Date.now() - [8, 4400, 14500][i] * 60000);
        return {
          id: crypto.randomUUID(),
          customerId,
          items,
          created,
          status,
          updated: new Date(+created + (i ? 35 : 3) * 60000),
          total: items.reduce((s, item) => s + item.price * item.quantity, 0),
          contact: { name, phone },
          due: new Date(+created + (i === 2 ? 30 : 50) * 60000),
          destination: i === 2 ? null : { ...home, id: homeId },
        };
      }),
    );
    await tx.insert(bookings).values({
      id: bookingId,
      date: day(-6),
      time: "19:30",
      name,
      email,
      guests: 2,
      notes: "Courtyard seating",
      status: "Completed",
    });
    await tx.insert(guestBookings).values({ bookingId, customerId });
    return customer;
  });
}
