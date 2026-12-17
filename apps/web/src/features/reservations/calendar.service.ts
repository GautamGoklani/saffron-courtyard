import type { Booking } from "../../../../../packages/shared";

function stamp(time: number) {
  return new Date(time).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}
export function calendarFile(b: Booking) {
  const start = Date.parse(b.date + "T" + b.time + ":00+05:30");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Saffron Courtyard//Reservations//EN",
    "BEGIN:VEVENT",
    "UID:" + crypto.randomUUID() + "@saffroncourtyard.example",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(start),
    "DTEND:" + stamp(start + 90 * 60000),
    "SUMMARY:Saffron Courtyard (demo) - table for " + b.guests,
    "LOCATION:C-Scheme Jaipur",
    "DESCRIPTION:Portfolio demonstration only. No real table is booked.",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
export function downloadCalendar(b: Booking) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([calendarFile(b)], { type: "text/calendar;charset=utf-8" }),
  );
  a.download = "saffron-courtyard.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
