import { expect, it } from "vitest";
import {
  closedMessage,
  day,
  defaults,
  describeHours,
  formatDate,
  formatTime,
  initial,
  isOpen,
  money,
  settings,
} from "../packages/shared";
import { address, orderRequest } from "../packages/shared/orders";
import { change, reserve, update } from "../packages/shared/reservations";
import { configure } from "../packages/shared/settings";
import { imageType } from "../apps/api/src/features/image";
import { visitor } from "../apps/api/src/visitor";
const at = (time: string, date = "2026-12-17") =>
  Date.parse(date + "T" + time + ":00+05:30");
const request = {
  name: "Test Guest",
  email: "guest@example.test",
  date: day(1),
  time: "19:30",
  guests: 4,
};
it("takes orders only while the kitchen is open", () => {
  expect(isOpen(defaults, at("11:59"))).toBe(false);
  expect(isOpen(defaults, at("12:00"))).toBe(true);
  expect(isOpen(defaults, at("16:00"))).toBe(false);
  expect(isOpen(defaults, at("22:59"))).toBe(true);
  expect(isOpen(defaults, at("23:00"))).toBe(false);
  const closed = { ...defaults, closed: ["2026-12-17"] };
  expect(isOpen(closed, at("13:00"))).toBe(false);
  expect(closedMessage(defaults, at("17:00"))).toContain("today at 6 pm");
  expect(closedMessage(defaults, at("23:30"))).toContain("tomorrow at 12 pm");
  expect(closedMessage(closed, at("23:30", "2026-12-16"))).toContain(
    "Fri, 18 Dec 2026 at 12 pm",
  );
});
it("formats dates, times, hours and prices", () => {
  expect(formatDate("2026-12-17")).toBe("Thu, 17 Dec 2026");
  expect(["00:00", "12:00", "19:30"].map(formatTime)).toEqual([
    "12 am",
    "12 pm",
    "7:30 pm",
  ]);
  expect(money(133500)).toBe("₹1,33,500");
  expect(describeHours(defaults.hours)).toBe(
    "Lunch 12 pm – 4 pm · Dinner 6 pm – 11 pm",
  );
});
it("changes a booking without counting its own seats twice", () => {
  const s = initial();
  s.settings.capacity = 4;
  const b = reserve(s, request);
  expect(change(s, b.id, { ...request, guests: 3 }).guests).toBe(3);
  reserve(s, { ...request, email: "b@example.test", time: "21:00" });
  expect(() => change(s, b.id, { ...request, time: "21:00" })).toThrow();
  expect(() => change(s, b.id, { ...request, date: day(-1) })).toThrow();
  update(s, b.id, "Cancelled");
  expect(() => change(s, b.id, request)).toThrow();
});
it("refuses a second table for the same guest and sitting", () => {
  const s = initial();
  const b = reserve(s, request);
  expect(() =>
    reserve(s, { ...request, email: "GUEST@example.test" }),
  ).toThrow(/already has a table/);
  update(s, b.id, "Cancelled");
  expect(reserve(s, request).status).toBe("Confirmed");
});
it("lets staff book larger parties without an email", () => {
  const s = initial();
  const party = { ...request, guests: 12, email: "", phone: "" };
  expect(() => reserve(s, party)).toThrow();
  expect(reserve(s, party, true).guests).toBe(12);
  expect(reserve(s, party, true).guests).toBe(12);
  expect(() => reserve(s, party, true)).toThrow();
});
it("completes a booking only after it starts", () => {
  const s = initial();
  const b = reserve(s, request);
  expect(() => update(s, b.id, "Completed")).toThrow(/once its sitting/);
  b.date = day(-1);
  expect(update(s, b.id, "Completed").status).toBe("Completed");
});
it("keeps settings editable when older bookings use a retired sitting", () => {
  const s = initial();
  const b = reserve(s, request);
  b.time = "15:00";
  configure(s, { ...s.settings, capacity: 30 });
  expect(s.settings.capacity).toBe(30);
  expect(() => configure(s, { ...s.settings, closed: [b.date] })).not.toThrow();
  const fresh = initial();
  reserve(fresh, request);
  expect(() =>
    configure(fresh, { ...fresh.settings, closed: [request.date] }),
  ).toThrow(/There are bookings/);
});
it("explains invalid details in plain words", () => {
  const first = (r: { error?: { issues: { message: string }[] } }) =>
    r.error?.issues[0].message;
  expect(first(settings.safeParse({ ...defaults, times: ["7pm"] }))).toBe(
    "Enter times as hours and minutes.",
  );
  expect(first(settings.safeParse({ ...defaults, times: ["17:00"] }))).toBe(
    "The 5 pm sitting is outside opening hours.",
  );
  expect(first(settings.safeParse({ ...defaults, categories: 5 }))).toBe(
    "Check the categories and try again.",
  );
  const home = {
    label: "Home",
    recipient: "Test Guest",
    phone: "9000000000",
    street: "1 Sample Road",
    area: "C-Scheme",
    pin: "302001",
  };
  expect(address.safeParse(home).success).toBe(true);
  expect(first(address.safeParse({ ...home, pin: "110001" }))).toMatch(
    /Jaipur only/,
  );
});
it("needs a contact for pickup and an address for delivery", () => {
  const base = {
    id: crypto.randomUUID(),
    items: [{ id: crypto.randomUUID(), quantity: 1, price: 10 }],
  };
  const contact = { name: "Test Guest", phone: "9000000000" };
  const ok = (extra: object) =>
    orderRequest.safeParse({ ...base, ...extra }).success;
  expect(ok({ method: "pickup", contact })).toBe(true);
  expect(ok({ method: "pickup" })).toBe(false);
  expect(ok({ method: "delivery" })).toBe(false);
  expect(ok({})).toBe(false);
});
it("accepts photos by their contents", () => {
  expect(imageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
  expect(imageType(Buffer.from("<svg></svg>"))).toBeNull();
});

it("counts one IPv6 connection as one visitor", () => {
  expect(visitor("203.0.113.9")).toBe("203.0.113.9");
  expect(visitor("2001:db8:1:2:3:4:5:6")).toBe(visitor("2001:db8:1:2:9::1"));
  expect(visitor("2001:db8::1")).toBe(visitor("2001:db8::2"));
  expect(visitor("2001:db8:1:2::1")).not.toBe(visitor("2001:db8:1:3::1"));
});
