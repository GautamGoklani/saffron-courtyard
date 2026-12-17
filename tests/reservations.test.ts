import { expect, it } from "vitest";
import { initial, day, slots } from "../packages/shared";
import { reserve, update } from "../packages/shared/reservations";
import { configure } from "../packages/shared/settings";
const request = {
  name: "Test Guest",
  email: "guest@example.test",
  date: day(1),
  time: "19:30",
  guests: 4,
};
it("blocks overbooking and releases cancelled seats", () => {
  const s = initial();
  s.settings.capacity = 4;
  const b = reserve(s, request);
  expect(() => reserve(s, request)).toThrow();
  expect(
    slots(s, request.date).find((x) => x.time === request.time)?.left,
  ).toBe(0);
  update(s, b.id, "Cancelled");
  expect(reserve(s, request).status).toBe("Confirmed");
});
it("rejects invalid dates, closures and party sizes", () => {
  const s = initial();
  for (const patch of [
    { date: day(-1) },
    { date: day(61) },
    { guests: 0 },
    { guests: 9 },
    { time: "02:00" },
  ])
    expect(() => reserve(s, { ...request, ...patch })).toThrow();
  configure(s, { ...s.settings, closed: [request.date] });
  expect(() => reserve(s, request)).toThrow();
});
it("guards existing bookings against settings changes", () => {
  const s = initial();
  reserve(s, request);
  expect(() => configure(s, { ...s.settings, capacity: 2 })).toThrow();
});
