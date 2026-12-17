import { useAccount, type User } from "../orders/customer";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../services/http";
import { toast } from "sonner";
let saving = Promise.resolve();
import { useSyncExternalStore } from "react";
const key = "saffron-saved";
function read(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(ids) ? ids.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}
let ids = read();
const uuid = /^[0-9a-f-]{36}$/i;
export const guestSaved = () => ids.filter((id) => uuid.test(id));
export function clearGuestSaved() {
  ids = [];
  try {
    localStorage.removeItem(key);
  } catch {}
  notify();
}
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function notify() {
  listeners.forEach((fn) => fn());
}
window.addEventListener("storage", (e) => {
  if (e.key === key) {
    ids = read();
    notify();
  }
});
export function useSaved() {
  const { data: user } = useAccount();
  const cache = useQueryClient();
  const anonymous = useSyncExternalStore(subscribe, () => ids);
  return {
    saved: user?.saved ?? anonymous,
    toggle: (id: string) => {
      if (user) {
        const saved = user.saved.includes(id)
          ? user.saved.filter((v) => v !== id)
          : [...user.saved, id];
        cache.setQueryData(["account"], { ...user, saved });
        saving = saving
          .then(async () => {
            if (cache.getQueryData<User>(["account"])?.id === user.id)
              await api("account/saved", saved);
          })
          .catch(() => {
            toast.error("Could not update saved dishes");
            cache.invalidateQueries({ queryKey: ["account"] });
          });
        return;
      }
      ids = ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id];
      try {
        localStorage.setItem(key, JSON.stringify(ids));
      } catch {}
      notify();
    },
  };
}
