import { api } from "../../services/http";
import { useQuery } from "@tanstack/react-query";
import { dishes, type Dish } from "../../../../../packages/shared";
export function useMenu(live = true) {
  const q = useQuery({
    queryKey: ["menu"],
    queryFn: () => api<Dish[]>("menu"),
    staleTime: live ? 0 : 60000,
    refetchInterval: live ? 5000 : false,
    retry: 1,
  });
  return {
    loading: q.isPending,
    items: q.data ?? (q.isError ? dishes : []),
    sample: q.isError,
  };
}
