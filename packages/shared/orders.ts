import { z } from "zod";
import { fullName, mobile } from "./index";
export const statuses = [
  "Received",
  "Preparing",
  "Ready",
  "Out for delivery",
  "Delivered",
  "Collected",
  "Cancelled",
] as const;
export type OrderStatus = (typeof statuses)[number];
export type OrderLine = {
  id: string;
  name: string;
  price: number;
  quantity: number;
};
export const address = z.object({
  label: z.string().trim().min(1, "Enter a label, such as Home.").max(40),
  recipient: fullName,
  phone: mobile,
  street: z
    .string()
    .trim()
    .min(4, "Enter the house, building and street.")
    .max(160),
  area: z.string().trim().min(2, "Enter the area in Jaipur.").max(80),
  pin: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, "Enter a six-digit PIN code.")
    .refine(
      (v) => v.startsWith("302"),
      "We deliver within Jaipur only. Enter a PIN code starting with 302.",
    ),
});
export type Address = z.infer<typeof address> & { id: string };
export const contact = z.object({ name: fullName, phone: mobile });
export type Contact = z.infer<typeof contact>;
export type Order = {
  contact: Contact | null;
  due: string | null;
  /** Why the order was cancelled. */
  note: string;
  destination: Address | null;
  updated: string | null;
  id: string;
  created: string;
  items: OrderLine[];
  total: number;
  status: OrderStatus;
};
export const checkout = z
  .object({
    id: z.uuid(),
    items: z
      .array(
        z.object({
          id: z.uuid(),
          quantity: z.number().int().min(1).max(20),
          price: z.number().int().positive(),
        }),
      )
      .min(1)
      .max(50),
  })
  .refine(
    (data) => new Set(data.items.map((i) => i.id)).size === data.items.length,
    "Each dish may appear only once",
  );
export const orderRequest = checkout.and(
  z.discriminatedUnion("method", [
    z.object({ method: z.literal("pickup"), contact }),
    z.object({
      method: z.literal("delivery"),
      addressId: z.uuid("Choose a delivery address."),
    }),
  ]),
);
/** Finished orders kept in the staff queue, beside every open one. */
export const recentOrders = 50;
export const cancelledByCustomer = "Cancelled by customer";
export const cancelReasons = [
  "Kitchen is too busy",
  "Dish unavailable",
  "Customer asked to cancel",
  "Could not reach customer",
];
export function transitions(
  order: Pick<Order, "status" | "destination">,
): OrderStatus[] {
  const next: Record<OrderStatus, OrderStatus[]> = {
    Received: ["Preparing", "Cancelled"],
    Preparing: ["Ready", "Cancelled"],
    Ready: [order.destination ? "Out for delivery" : "Collected", "Cancelled"],
    "Out for delivery": ["Delivered"],
    Delivered: [],
    Collected: [],
    Cancelled: [],
  };
  return next[order.status];
}
