import { useQuery } from "@tanstack/react-query";
import { api } from "../../services/http";
export type User = {
  id: string;
  email: string;
  demo: boolean;
  name: string;
  phone: string;
  saved: string[];
  defaultAddress: string | null;
};
export function useAccount() {
  return useQuery({
    queryKey: ["account"],
    queryFn: () => api<User | null>("account"),
    staleTime: 10000,
    retry: false,
  });
}
