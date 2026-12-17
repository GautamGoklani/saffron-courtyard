import { api } from "../../services/http";
import {
  initial,
  day,
  type State,
  type Booking,
} from "../../../../../packages/shared";
import { save, remove } from "../../../../../packages/shared/menu";
import { reserve, update } from "../../../../../packages/shared/reservations";
import { z } from "zod";
import { configure } from "../../../../../packages/shared/settings";
export const login = (password: string) => api("login", { password });
export const logout = () => api("logout", {});
export const load = () => api<State>("admin/state");
export function demo() {
  const s = initial();
  s.bookings.push({
    id: crypto.randomUUID(),
    name: "Asha Rao",
    guests: 4,
    date: day(1),
    time: "19:30",
    email: "asha@example.test",
    notes: "Courtyard please",
    status: "Confirmed",
  });
  return s;
}
export async function change(
  s: State,
  action: string,
  b: any,
  preview: boolean,
) {
  if (!preview) {
    await api("admin/" + action, b);
    return load();
  }
  const copy = structuredClone(s);
  try {
    if (action === "dish") save(copy, b);
    if (action === "remove") remove(copy, b.id);
    if (action === "status") update(copy, b.id, b.status);
    if (action === "settings") configure(copy, b);
    if (action === "booking") reserve(copy, b, true);
  } catch (e) {
    throw e instanceof z.ZodError ? Error(e.issues[0].message) : e;
  }
  return copy;
}
export function csv(list: Booking[]) {
  const columns = [
    "date",
    "time",
    "name",
    "email",
    "phone",
    "guests",
    "status",
    "notes",
  ] as const;
  const lines = list.map((b) =>
    columns
      .map(
        (k) =>
          '"' +
          String(b[k] ?? "")
            .replace(/^[\s]*[=+@-]/, "'$&")
            .replaceAll('"', '""') +
          '"',
      )
      .join(","),
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([[columns.join(","), ...lines].join("\r\n")], {
      type: "text/csv",
    }),
  );
  a.download = "reservations.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
