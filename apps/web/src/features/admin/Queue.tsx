import { Confirm, Select } from "../../Controls";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../services/http";
import { OrderCard } from "../orders/Shop";
import {
  cancelReasons,
  recentOrders,
  statuses,
  transitions,
  type Order,
  type OrderStatus,
} from "../../../../../packages/shared/orders";
import { dishes } from "../../../../../packages/shared";
type Ticket = Order & { email: string };
export const isOpen = (o: Ticket) => transitions(o).length > 0;
function examples(): Ticket[] {
  return ["Asha", "Kabir", "Mira"].map((name, index) => {
    const items = dishes
      .slice(index, index + 2)
      .map(({ id, name, price }, i) => ({ id, name, price, quantity: i + 1 }));
    return {
      destination: null,
      contact: { name, phone: "900000000" + index },
      due: new Date(Date.now() + (25 - index * 5) * 60000).toISOString(),
      note: "",
      updated: null,
      id: crypto.randomUUID(),
      email: name.toLowerCase() + "@example.test",
      created: new Date(Date.now() - (index + 1) * 300000).toISOString(),
      items,
      total: items.reduce((n, i) => n + i.price * i.quantity, 0),
      status: statuses[index],
    };
  });
}
export function useQueue(enabled: boolean, preview: boolean) {
  const [samples, set] = useState(examples);
  const query = useQuery({
    queryKey: ["staffOrders", preview],
    queryFn: () => api<Ticket[]>(preview ? "orders/demo" : "admin/orders"),
    enabled,
    refetchInterval: 5000,
    retry: false,
    gcTime: 0,
  });
  return {
    tickets: preview ? [...(query.data ?? []), ...samples] : (query.data ?? []),
    reset: () => set(examples()),
    set,
    query,
    preview,
  };
}
function TicketActions({
  ticket,
  queue,
}: {
  ticket: Ticket;
  queue: ReturnType<typeof useQueue>;
}) {
  const cache = useQueryClient();
  const change = useMutation({
    mutationFn: async ({
      status,
      note,
    }: {
      status: OrderStatus;
      note?: string;
    }) => {
      if (queue.preview && ticket.email.endsWith("@example.test"))
        queue.set((old) =>
          old.map((o) => (o.id === ticket.id ? { ...o, status, note: note ?? "" } : o)),
        );
      else
        await api(queue.preview ? "orders/demo" : "admin/orders", {
          id: ticket.id,
          from: ticket.status,
          status,
          note,
        });
    },
    onError: (e) => toast.error(e.message),
    onSettled: async () => {
      await cache.invalidateQueries({ queryKey: ["myOrders"] });
      await cache.invalidateQueries({ queryKey: ["staffOrders"] });
    },
  });
  return (
    <div className="ticketActions">
      {transitions(ticket).map((status) =>
        status === "Cancelled" ? (
          <Confirm
            key={status}
            question={"Cancel order #" + ticket.id.slice(0, 8) + "?"}
            detail="The customer will see the reason."
            options={cancelReasons}
            onConfirm={(note) => change.mutate({ status, note })}
          >
            Cancel
          </Confirm>
        ) : (
          <button
            key={status}
            disabled={change.isPending}
            onClick={() => {
              change.mutate({ status });
            }}
          >
            {status === "Preparing"
              ? "Start preparing"
              : status === "Ready"
                ? "Mark ready"
                : status === "Collected"
                  ? "Mark collected"
                  : status === "Out for delivery"
                    ? "Dispatch order"
                    : "Mark delivered"}
          </button>
        ),
      )}
    </div>
  );
}
export function Queue({ queue }: { queue: ReturnType<typeof useQueue> }) {
  const [method, choose] = useState("All");
  const [filter, set] = useState("Active"),
    [search, find] = useState("");
  const { tickets, preview, query } = queue;
  const match = (o: Ticket, f: string) =>
    f === "All" || (f === "Active" ? isOpen(o) : o.status === f);
  const matching = tickets.filter(
    (o) =>
      method === "All" || method === (o.destination ? "Delivery" : "Pickup"),
  );
  const rows = matching
    .filter(
      (o) =>
        match(o, filter) &&
        [
          o.id,
          o.email,
          o.contact?.name,
          o.contact?.phone,
          o.destination?.recipient,
          o.destination?.area,
          o.destination?.phone,
          ...o.items.map((i) => i.name),
        ]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase().trim().replace(/^#/, "")),
    )
    .sort(
      (a, b) =>
        (preview
          ? Number(a.email.endsWith("@example.test")) -
            Number(b.email.endsWith("@example.test"))
          : 0) ||
        (filter === "Active" ? 1 : -1) * a.created.localeCompare(b.created),
    );
  return (
    <>
      {preview && (
        <p>
          Demo customer orders from this browser appear first. Their updates are
          saved. Sample tickets reset on exit.
        </p>
      )}
      <div className="tools">
        <Select
          label="Fulfilment"
          items={[["All", "All orders"], "Pickup", "Delivery"]}
          value={method}
          onChange={choose}
        />
        <input
          type="search"
          aria-label="Search orders"
          placeholder="Order #, name, phone or dish"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <span>
          {preview
            ? "Demo queue"
            : filter === "Active"
              ? "Oldest first"
              : "Newest first"}
        </span>
        {!preview && (
          <button className="outline" onClick={() => query.refetch()}>
            Refresh
          </button>
        )}
      </div>
      {!preview && !["Active", "Received", "Preparing", "Ready"].includes(filter) && (
        <p>Showing the latest {recentOrders} finished orders.</p>
      )}
      <div className="queueTabs">
        {["Active", ...statuses, "All"].map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => set(f)}>
            {f} · {matching.filter((o) => match(o, f)).length}
          </button>
        ))}
      </div>
      {!preview && query.isPending ? (
        <p>Loading orders…</p>
      ) : query.error ? (
        <p role="alert">{query.error.message}</p>
      ) : !rows.length ? (
        <p>No orders match this view.</p>
      ) : (
        <div className="tickets">
          {rows.map((ticket) => (
            <div key={ticket.id}>
              <OrderCard order={ticket} />
              <TicketActions ticket={ticket} queue={queue} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
