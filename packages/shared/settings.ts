import {
  settings,
  day,
  formatDate,
  formatTime,
  type Booking,
  type Settings,
  type State,
} from "./index";
import { HTTPException } from "hono/http-exception";
/** Finds upcoming bookings that a configuration cannot honour. */
function conflicts(bookings: Booking[], value: Settings) {
  const loads = new Map<string, number>();
  const found = new Map<string, Booking>();
  for (const b of bookings) {
    if (b.date < day() || b.status !== "Confirmed") continue;
    const key = b.date + b.time;
    const total = (loads.get(key) || 0) + b.guests;
    loads.set(key, total);
    if (
      value.closed.includes(b.date) ||
      !value.times.includes(b.time) ||
      total > value.capacity
    )
      found.set(key, b);
  }
  return found;
}
export function configure(s: State, input: unknown) {
  const value = settings.parse(input);
  value.categories = [...new Set(value.categories)];
  value.times = [...new Set(value.times)].sort();
  value.closed = [...new Set(value.closed)].sort();
  if (s.menu.some((d) => !value.categories.includes(d.category)))
    throw new HTTPException(409, {
      message: "Move dishes out of the category first.",
    });
  // Bookings kept from an earlier timetable must not block other changes.
  const known = conflicts(s.bookings, s.settings);
  for (const [key, b] of conflicts(s.bookings, value))
    if (!known.has(key))
      throw new HTTPException(409, {
        message:
          "There are bookings on " +
          formatDate(b.date) +
          " at " +
          formatTime(b.time) +
          ". Move or cancel them first.",
      });
  s.settings = value;
}
