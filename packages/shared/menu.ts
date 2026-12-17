import { dish, type State } from "./index";
import { HTTPException } from "hono/http-exception";
export function save(s: State, input: unknown) {
  const d = dish.parse(input);
  if (!s.settings.categories.includes(d.category))
    throw new HTTPException(400, { message: "Unknown category" });
  const i = s.menu.findIndex((item) => item.id === d.id);
  if (i < 0) s.menu.push(d);
  else s.menu[i] = d;
}
export function remove(s: State, id: string) {
  s.menu = s.menu.filter((d) => d.id !== id);
}
