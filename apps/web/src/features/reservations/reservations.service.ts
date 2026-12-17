import { api } from "../../services/http";
import type { Booking } from "../../../../../packages/shared";
export const service = {
  availability: (date: string, booking?: string) =>
    api<{ time: string; left: number }[]>(
      "slots?date=" + date + (booking ? "&booking=" + booking : ""),
    ),
  change: (id: string, input: unknown) =>
    api<Booking>("bookings/" + id + "/change", input),
  book: (input: unknown) => api<Booking>("bookings", input),
  find: (id: string) => api<Booking>("bookings/" + id),
  cancel: (id: string) => api<Booking>("bookings/" + id + "/cancel", {}),
};
