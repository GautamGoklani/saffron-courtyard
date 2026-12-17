import {
  reservation,
  sitting,
  slots,
  staffReservation,
  startsAt,
  type State,
  type Booking,
} from "./index";
import { HTTPException } from "hono/http-exception";
const refuse = (message: string) => new HTTPException(409, { message });
/** Staff can seat a walk-in up to this long after a sitting begins. */
export const walkInGrace = 60 * 60000;
function place(
  s: State,
  want: Pick<Booking, "date" | "time" | "guests" | "email">,
  own?: Booking,
  grace = 0,
) {
  if (
    want.email &&
    s.bookings.some(
      (b) =>
        b.id !== own?.id &&
        b.status === "Confirmed" &&
        b.date === want.date &&
        b.time === want.time &&
        b.email.toLowerCase() === want.email.toLowerCase(),
    )
  )
    throw refuse(
      "This email already has a table for that sitting. Change the existing booking instead.",
    );
  const others = {
    ...s,
    bookings: s.bookings.filter((b) => b.id !== own?.id),
  };
  const slot = slots(others, want.date, grace).find(
    (t) => t.time === want.time,
  );
  if (!slot || slot.left < want.guests)
    throw refuse("That sitting is unavailable. Please choose another time.");
}
export function reserve(s: State, input: unknown, staff = false) {
  const data = (staff ? staffReservation : reservation).parse(input);
  place(s, data, undefined, staff ? walkInGrace : 0);
  const booking: Booking = {
    phone: "",
    ...data,
    id: crypto.randomUUID(),
    status: "Confirmed",
  };
  s.bookings.push(booking);
  return booking;
}
export function lookup(s: State, id: string) {
  const booking = s.bookings.find((b) => b.id === id);
  if (!booking)
    throw new HTTPException(404, { message: "Reservation not found" });
  return booking;
}
/** Guests can change or cancel until their sitting begins. */
function upcoming(b: Booking) {
  if (b.status !== "Confirmed") throw refuse("Reservation is already final");
  if (startsAt(b) <= Date.now())
    throw refuse("This sitting has already started.");
}
export function change(s: State, id: string, input: unknown) {
  const b = lookup(s, id);
  upcoming(b);
  // Larger parties are arranged by staff, so they may keep their size.
  const data = (
    b.guests > 8
      ? sitting.extend({ guests: staffReservation.shape.guests.max(b.guests) })
      : sitting
  ).parse(input);
  place(s, { ...data, email: b.email }, b);
  return Object.assign(b, data);
}
export function cancel(s: State, id: string) {
  const b = lookup(s, id);
  upcoming(b);
  b.status = "Cancelled";
  return b;
}
export function update(s: State, id: string, status: Booking["status"]) {
  const b = lookup(s, id);
  if (b.status !== "Confirmed" || status === "Confirmed")
    throw refuse("Reservation is already final");
  if (status === "Completed" && startsAt(b) > Date.now())
    throw refuse("You can complete a booking once its sitting has started.");
  b.status = status;
  return b;
}
