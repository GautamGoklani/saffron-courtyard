import { it, expect } from "vitest";
import { calendarFile } from "../apps/web/src/features/reservations/calendar.service";
it("exports a Jaipur sitting in UTC without contact details or special requests", () => {
  const file = calendarFile({
    name: "Example guest",
    email: "private@example.test",
    notes: "Private message",
    id: "secret-booking-token",
    date: "2027-01-01",
    time: "19:30",
    guests: 2,
    status: "Confirmed",
  });
  expect(file).toContain("DTSTART:20270101T140000Z");
  expect(file).toContain("DTEND:20270101T153000Z");
  expect(file).not.toMatch(/private|Example guest|secret-booking-token/i);
});
