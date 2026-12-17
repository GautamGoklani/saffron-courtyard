import { z } from "zod";
import { formatDate, formatTime, local } from "./format";
export * from "./format";
// Guests see these messages. Never expose validator internals.
z.config({
  customError: (issue) => {
    const field = issue.path
      ?.filter((p) => typeof p === "string")
      .pop();
    return field
      ? "Check the " + String(field) + " and try again."
      : "Check the details and try again.";
  },
});
export const categories = ["Starters", "Mains", "Breads", "Desserts", "Drinks"];
export const photos: [string, string][] = [
  ["butter", "Butter chicken"],
  ["paneer", "Paneer tikka"],
  ["biryani", "Biryani"],
  ["kebab", "Dahi kebabs"],
  ["dal", "Dal makhani"],
  ["naan", "Garlic naan"],
  ["kulfi", "Kulfi"],
  ["lassi", "Rose lassi"],
  ["feast", "Shared table"],
  ["kitchen", "At the tandoor"],
  ["courtyard", "Courtyard"],
];
export const uploadPath = "/api/photos/";
export const dish = z.object({
  id: z.string().uuid(),
  name: z
    .string()
    .trim()
    .min(2, "Enter a dish name of at least 2 characters.")
    .max(70, "Keep the dish name under 70 characters."),
  description: z
    .string()
    .trim()
    .min(2, "Enter a short description.")
    .max(220, "Keep the description under 220 characters."),
  price: z
    .number("Enter a price in whole rupees.")
    .int("Enter a price in whole rupees.")
    .positive("Enter a price above ₹0.")
    .max(99999, "Enter a price below ₹1,00,000."),
  category: z.string().trim().min(1).max(30),
  veg: z.boolean(),
  available: z.boolean(),
  photo: z
    .string()
    .refine(
      (v) =>
        v === "" ||
        photos.some(([name]) => name === v) ||
        (v.startsWith(uploadPath) &&
          z.uuid().safeParse(v.slice(uploadPath.length)).success),
      "Choose a photo from the list or upload one.",
    ),
});
export type Dish = z.infer<typeof dish>;
export const dishes: Dish[] = [
  [
    "Butter Chicken",
    "Tandoor-roasted chicken, tomato, kasuri methi and cream",
    545,
    "Mains",
    false,
    "butter",
  ],
  [
    "Achari Paneer Tikka",
    "Charred cottage cheese, pickling spices and mint chutney",
    395,
    "Starters",
    true,
    "paneer",
  ],
  [
    "Gosht Dum Biryani",
    "Slow-cooked lamb, saffron basmati and crisp onions",
    625,
    "Mains",
    false,
    "biryani",
  ],
  [
    "Dahi Kebabs",
    "Hung curd, cardamom and a crisp breadcrumb crust",
    325,
    "Starters",
    true,
    "kebab",
  ],
  [
    "Dal Makhani",
    "Black lentils simmered overnight with butter",
    375,
    "Mains",
    true,
    "dal",
  ],
  [
    "Garlic Naan",
    "Hand-stretched flatbread with garlic and coriander",
    95,
    "Breads",
    true,
    "naan",
  ],
  [
    "Kesar Kulfi",
    "Saffron milk, almonds and pistachio",
    225,
    "Desserts",
    true,
    "kulfi",
  ],
  ["Rose Lassi", "Churned yoghurt with rose petals", 165, "Drinks", true, "lassi"],
].map(([name, description, price, category, veg, photo], i) =>
  dish.parse({
    id: "1bb4b710-8f61-4f9a-873d-00000000000" + i,
    name,
    description,
    price,
    category,
    veg,
    photo,
    available: true,
  }),
);
const clock = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter times as hours and minutes.");
const period = z
  .object({ name: z.string().trim().min(1).max(20), open: clock, close: clock })
  .refine((p) => p.open < p.close, "Closing time must be after opening time.");
const minutes = z
  .number("Enter the estimate in minutes.")
  .int("Enter the estimate in whole minutes.")
  .min(5, "Estimates must be at least 5 minutes.")
  .max(240, "Estimates must be 240 minutes or less.");
export type Settings = z.infer<typeof settings>;
export const settings = z
  .object({
    capacity: z
      .number("Enter the number of seats.")
      .int("Enter a whole number of seats.")
      .min(1, "Enter at least 1 seat.")
      .max(200, "Enter 200 seats or fewer."),
    times: z
      .array(clock)
      .min(1, "Add at least one sitting.")
      .max(24, "Add 24 sittings or fewer."),
    closed: z.array(z.iso.date("Choose a valid closed date.")),
    categories: z
      .array(dish.shape.category)
      .min(1, "Add at least one menu category.")
      .max(30, "Add 30 categories or fewer."),
    hours: z.array(period).min(1).max(4),
    prep: z.object({ pickup: minutes, delivery: minutes }),
  })
  .superRefine((value, ctx) => {
    const late = value.times.find(
      (t) => !value.hours.some((p) => t >= p.open && t < p.close),
    );
    if (late)
      ctx.addIssue({
        code: "custom",
        path: ["times"],
        message:
          "The " + formatTime(late) + " sitting is outside opening hours.",
      });
  });
export const defaults: Settings = {
  capacity: 24,
  times: ["12:00", "13:30", "14:30", "18:00", "19:30", "21:00"],
  closed: [],
  categories,
  hours: [
    { name: "Lunch", open: "12:00", close: "16:00" },
    { name: "Dinner", open: "18:00", close: "23:00" },
  ],
  prep: { pickup: 30, delivery: 50 },
};
export function day(offset = 0) {
  return new Date(Date.now() + 19800000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}
export const mobile = z
  .string()
  .trim()
  .regex(/^[6-9][0-9]{9}$/, "Enter a 10-digit Indian mobile number.");
export const fullName = z
  .string()
  .trim()
  .min(2, "Enter a name of at least 2 characters.")
  .max(80, "Keep the name under 80 characters.");
export const sitting = z.object({
  date: z.iso.date("Choose a date."),
  time: z.string().length(5, "Choose a sitting."),
  guests: z
    .number()
    .int()
    .min(1, "Choose at least 1 guest.")
    .max(8, "For more than 8 guests, please contact the restaurant."),
});
export const reservation = sitting.extend({
  name: fullName,
  email: z.email("Enter a valid email address.").max(180),
  notes: z
    .string()
    .max(300, "Keep special requests under 300 characters.")
    .default(""),
});
/** Phone and walk-in bookings taken by staff. */
export const staffReservation = reservation.extend({
  guests: z
    .number("Enter the number of guests.")
    .int()
    .min(1, "Enter at least 1 guest.")
    .max(200),
  email: z.union(
    [z.literal(""), reservation.shape.email],
    "Enter a valid email address.",
  ),
  phone: z.union([z.literal(""), mobile], "Enter a 10-digit mobile number."),
});
export const status = z.enum(["Confirmed", "Cancelled", "Completed"]);
export type Booking = z.infer<typeof reservation> & {
  id: string;
  phone?: string;
  status: z.infer<typeof status>;
};
export type State = {
  menu: Dish[];
  settings: Settings;
  bookings: Booking[];
};
export function initial(): State {
  return structuredClone({ menu: dishes, settings: defaults, bookings: [] });
}
/** Days of finished bookings shown to staff. Open ones are always listed. */
export const bookingHistory = 30;
export const startsAt = (b: { date: string; time: string }) =>
  Date.parse(b.date + "T" + b.time + ":00+05:30");
/** Orders are taken while the kitchen is open. Times are in Jaipur. */
export function isOpen(
  s: Pick<Settings, "hours" | "closed">,
  now = Date.now(),
) {
  const { date, time } = local(now);
  return (
    !s.closed.includes(date) &&
    s.hours.some((p) => time >= p.open && time < p.close)
  );
}
export function nextOpening(
  s: Pick<Settings, "hours" | "closed">,
  now = Date.now(),
) {
  const { date: today, time } = local(now);
  for (let i = 0; i < 366; i++) {
    const { date } = local(now + i * 86400000);
    if (s.closed.includes(date)) continue;
    const open = s.hours
      .map((p) => p.open)
      .sort()
      .find((t) => date > today || t > time);
    if (open)
      return (
        (i === 0 ? "today" : i === 1 ? "tomorrow" : formatDate(date)) +
        " at " +
        formatTime(open)
      );
  }
  return null;
}
export function closedMessage(
  s: Pick<Settings, "hours" | "closed">,
  now = Date.now(),
) {
  const next = nextOpening(s, now);
  return (
    "The kitchen is closed right now." +
    (next ? " Ordering opens " + next + "." : "")
  );
}
export const describeHours = (hours: Settings["hours"]) =>
  hours
    .map((p) => p.name + " " + formatTime(p.open) + " – " + formatTime(p.close))
    .join(" · ");
/** grace lets staff seat guests shortly after a sitting begins. */
export function slots(s: State, date: string, grace = 0) {
  if (date < day() || date > day(60) || s.settings.closed.includes(date))
    return [];
  return s.settings.times
    .filter((time) => startsAt({ date, time }) + grace > Date.now())
    .sort()
    .map((time) => ({
      time,
      left:
        s.settings.capacity -
        s.bookings
          .filter(
            (b) =>
              b.date === date && b.time === time && b.status !== "Cancelled",
          )
          .reduce((a, b) => a + b.guests, 0),
    }));
}
