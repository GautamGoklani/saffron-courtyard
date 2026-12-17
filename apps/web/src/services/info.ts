import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { defaults, type Settings } from "../../../../packages/shared";
import { api } from "./http";
export type Info = Pick<Settings, "hours" | "closed" | "prep" | "categories">;
/** Opening hours and estimates, as set by staff. */
export function useInfo(): Info {
  const { data } = useQuery({
    queryKey: ["info"],
    queryFn: () => api<Info>("info"),
    staleTime: 30000,
    refetchInterval: 60000,
  });
  return data ?? defaults;
}
/** Re-renders on a timer so open and closed states stay current. */
export function useNow() {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => set(Date.now()), 20000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
export const maps =
  "https://www.google.com/maps/dir/?api=1&destination=C-Scheme+Jaipur";
