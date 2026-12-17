import type { Address, Contact, OrderLine, OrderStatus } from "../shared/orders";
import {
  timestamp,
  pgTable,
  text,
  integer,
  uuid,
  date,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import type { State, Dish, Booking } from "../shared";
export const configuration = pgTable("configuration", {
  id: integer().primaryKey(),
  value: jsonb().$type<State["settings"]>().notNull(),
});
export const menu = pgTable("menu", {
  id: uuid().primaryKey(),
  value: jsonb().$type<Dish>().notNull(),
  position: integer().notNull(),
});
export const bookings = pgTable(
  "reservations",
  {
    id: uuid().primaryKey(),
    date: date().notNull(),
    time: text().notNull(),
    guests: integer().notNull(),
    name: text().notNull(),
    email: text().notNull(),
    phone: text().notNull().default(""),
    notes: text().notNull(),
    status: text().$type<Booking["status"]>().notNull(),
  },
  (t) => [
    index("sitting").on(t.date, t.time),
    index("booking_status").on(t.status),
  ],
);

export const customers = pgTable("customers", {
  id: uuid().primaryKey().defaultRandom(),
  email: text().notNull().unique(),
  name: text().notNull().default(""),
  phone: text().notNull().default(""),
  saved: jsonb().$type<string[]>().notNull().default([]),
  defaultAddress: uuid(),
  passwordHash: text().notNull(),
});

export const sessions = pgTable("customer_sessions", {
  digest: text().primaryKey(),
  customerId: uuid()
    .notNull()
    .references(() => customers.id),
  expires: timestamp({ withTimezone: true }).notNull(),
});

export const addresses = pgTable(
  "addresses",
  {
    id: uuid().primaryKey().defaultRandom(),
    customerId: uuid()
      .notNull()
      .references(() => customers.id),
    value: jsonb().$type<Omit<Address, "id">>().notNull(),
  },
  (t) => [index("address_owner").on(t.customerId)],
);
export const orders = pgTable(
  "orders",
  {
    id: uuid().primaryKey(),
    customerId: uuid()
      .notNull()
      .references(() => customers.id),
    destination: jsonb().$type<Address>(),
    contact: jsonb().$type<Contact>(),
    due: timestamp({ withTimezone: true }),
    note: text().notNull().default(""),
    updated: timestamp({ withTimezone: true }),
    created: timestamp({ withTimezone: true }).defaultNow().notNull(),
    items: jsonb().$type<OrderLine[]>().notNull(),
    total: integer().notNull(),
    status: text().$type<OrderStatus>().notNull().default("Received"),
  },
  (t) => [
    index("customer_orders").on(t.customerId, t.created),
    index("order_queue").on(t.status, t.created),
  ],
);

export const guestBookings = pgTable("customer_bookings", {
  bookingId: uuid()
    .primaryKey()
    .references(() => bookings.id),
  customerId: uuid()
    .notNull()
    .references(() => customers.id),
});
