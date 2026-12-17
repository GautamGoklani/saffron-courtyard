import { api } from "../../services/http";
import type { User } from "./customer";
import { clearGuestSaved, guestSaved } from "../menu/saved.service";
const key = "saffron-bookings";
function bookings(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(ids) ? ids.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}
/** Remembers a table booked while signed out, for this browser only. */
export function rememberBooking(id: string) {
  try {
    localStorage.setItem(key, JSON.stringify([...bookings(), id].slice(-50)));
  } catch {}
}
/**
 * Moves what a guest did while signed out into the account they just opened.
 * Demo accounts end at sign-out, so the browser keeps its own copy for those.
 */
export async function adopt(user: User): Promise<User> {
  let saved = user.saved;
  const dishes = guestSaved();
  if (dishes.length)
    try {
      const merged = [...new Set([...saved, ...dishes])];
      await api("account/saved", merged);
      saved = merged;
      if (!user.demo) clearGuestSaved();
    } catch {}
  const tables = bookings();
  if (tables.length)
    try {
      await api("account/claim", tables);
      if (!user.demo) localStorage.removeItem(key);
    } catch {}
  return { ...user, saved };
}
