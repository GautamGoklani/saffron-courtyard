import { transact } from "../../../../../packages/database/repository";
import {
  cancel,
  change,
  lookup,
  reserve,
  update,
} from "../../../../../packages/shared/reservations";
import {
  reservation,
  sitting,
  staffReservation,
  slots,
  type Booking,
} from "../../../../../packages/shared";
/** Leaves out the guest's own booking so they can keep or adjust its seats. */
export const availability = (date: string, own?: string) =>
  transact(
    (s) =>
      slots({ ...s, bookings: s.bookings.filter((b) => b.id !== own) }, date),
    false,
    date,
  );
export async function bookForGuest(input: unknown) {
  const data = staffReservation.parse(input);
  return transact((s) => reserve(s, data, true), true, data.date);
}
export async function changeBooking(id: string, input: unknown) {
  // change() applies the stricter party-size rules.
  const { date } = sitting.pick({ date: true }).parse(input);
  return transact((s) => change(s, id, input), true, date, id);
}
export const cancelBooking = (id: string) =>
  transact((s) => cancel(s, id), true, undefined, id);
export async function book(input: unknown, customerId?: string) {
  const data = reservation.parse(input);
  return transact(
    (s) => reserve(s, data),
    true,
    data.date,
    undefined,
    customerId,
  );
}
export const findBooking = (id: string) =>
  transact((s) => lookup(s, id), false, undefined, id);
export const setStatus = (id: string, status: Booking["status"]) =>
  transact((s) => update(s, id, status), true, undefined, id);
