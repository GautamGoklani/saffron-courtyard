import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { z } from "zod";
import { checkout } from "../../../../../packages/shared/orders";
type Cart = z.infer<typeof checkout>;
type Line = Cart["items"][number];
const choice = z.object({
  method: z.enum(["pickup", "delivery"]),
  addressId: z.string(),
});
type Choice = z.infer<typeof choice>;
const key = "courtyard-cart";
const choiceKey = "courtyard-fulfilment";
const pickup: Choice = { method: "pickup", addressId: "" };
function empty(): Cart {
  return { id: crypto.randomUUID(), items: [] };
}
function read<T>(name: string, schema: z.ZodType<T>, fallback: () => T) {
  try {
    return schema.parse(JSON.parse(sessionStorage.getItem(name) || "null"));
  } catch {
    return fallback();
  }
}
function write(name: string, value: unknown) {
  try {
    sessionStorage.setItem(name, JSON.stringify(value));
  } catch {}
}
const CartContext = createContext<{
  cart: Cart;
  choice: Choice;
  choose: (patch: Partial<Choice>) => void;
  update: (line: Line) => void;
  reorder: (lines: Line[]) => boolean;
  clear: () => void;
} | null>(null);
export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, set] = useState(() => read(key, checkout, empty));
  const [selected, select] = useState(() =>
    read(choiceKey, choice, () => pickup),
  );
  function save(next: Cart) {
    set(next);
    write(key, next);
  }
  const choose = useCallback((patch: Partial<Choice>) => {
    select((old) => {
      const next = { ...old, ...patch };
      write(choiceKey, next);
      return next;
    });
  }, []);
  function update({ id, price, quantity }: Line) {
    const items = cart.items.slice();
    const index = items.findIndex((i) => i.id === id);
    if (index < 0 && quantity > 0) items.push({ id, quantity, price });
    else if (index >= 0 && quantity > 0) items[index] = { id, quantity, price };
    else if (index >= 0) items.splice(index, 1);
    save({ id: crypto.randomUUID(), items });
  }
  function reorder(lines: Line[]) {
    const items = cart.items.map((i) => ({ ...i }));
    for (const line of lines) {
      const found = items.find((i) => i.id === line.id);
      if (found) found.quantity += line.quantity;
      else items.push(line);
    }
    const result = checkout.safeParse({ id: crypto.randomUUID(), items });
    if (!result.success) return false;
    save(result.data);
    return true;
  }
  return (
    <CartContext.Provider
      value={{
        cart,
        choice: selected,
        choose,
        update,
        reorder,
        clear: () => {
          save(empty());
          choose(pickup);
        },
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
export function useCart() {
  return useContext(CartContext)!;
}
