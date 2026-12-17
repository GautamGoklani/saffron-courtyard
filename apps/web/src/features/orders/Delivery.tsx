import { useAccount, type User } from "./customer";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, MapPin, Plus } from "lucide-react";
import { formatClock, formatStamp } from "../../../../../packages/shared";
import {
  address,
  cancelledByCustomer,
  type Address,
  type Order,
} from "../../../../../packages/shared/orders";
import { api } from "../../services/http";
import { Confirm } from "../../Controls";

export function Destination({ value }: { value: Address }) {
  return (
    <div className="destination">
      <b>
        {value.label} · {value.recipient}
      </b>
      <div>
        {value.street}, {value.area}, Jaipur {value.pin}
      </div>
      <div>{value.phone}</div>
    </div>
  );
}

type BookProps = {
  userId: string;
  selected?: string;
  choose?: (id: string) => void;
};
export function AddressBook({ userId, selected, choose }: BookProps) {
  const cache = useQueryClient();
  const { data: user } = useAccount();
  const queryKey = ["addresses", userId];
  const list = useQuery({
    queryKey,
    queryFn: () => api<Address[]>("addresses"),
    retry: false,
    gcTime: 0,
  });
  const [edit, setEdit] = useState<Address | "new" | null>(null);
  const [issue, setIssue] = useState("");
  const preferred = list.data?.find((r) => r.id === user?.defaultAddress);
  const standard = preferred ?? list.data?.[0];
  const rows =
    list.data && standard
      ? [standard, ...list.data.filter((r) => r !== standard)]
      : list.data;
  const current = rows?.find((r) => r.id === selected);
  const editing = edit === "new" ? undefined : edit;
  useEffect(() => {
    if (!choose) return;
    const next =
      edit || list.error
        ? ""
        : list.data && !current
          ? (standard?.id ?? "")
          : selected;
    if (next !== selected) choose(next ?? "");
  }, [edit, list.data, current, standard, selected, list.error, choose]);
  const prefer = useMutation({
    mutationFn: (id: string) => api("addresses/default", { id }),
    onSuccess: (_, id) =>
      cache.setQueryData<User | null>(
        ["account"],
        (old) => old && { ...old, defaultAddress: id },
      ),
    onError: (e) => setIssue(e.message),
  });
  const save = useMutation({
    mutationFn: (data: Omit<Address, "id">) =>
      api<Address>("addresses", { ...data, id: editing?.id }),
    onSuccess: (row) => {
      cache.setQueryData<Address[]>(queryKey, (old) => [
        row,
        ...(old ?? []).filter((a) => a.id !== row.id),
      ]);
      setEdit(null);
      choose?.(row.id);
    },
    onError: (e) => setIssue(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api("addresses/remove", { id }),
    onSuccess: (_, id) =>
      cache.setQueryData<Address[]>(queryKey, (old) =>
        old?.filter((a) => a.id !== id),
      ),
    onError: (e) => setIssue(e.message),
  });
  if (list.isPending) return <p>Loading addresses…</p>;
  if (list.error)
    return (
      <p role="alert">
        {list.error.message}{" "}
        <button type="button" onClick={() => list.refetch()}>
          Retry
        </button>
      </p>
    );
  const form = edit || (!rows?.length && choose);
  return (
    <div className="addressBook">
      <div className="bookHeading">
        <MapPin size={18} />
        <b>{choose ? "Delivery address" : "Saved addresses"}</b>
        {!form && (
          <button
            type="button"
            className="outline"
            onClick={() => {
              setIssue("");
              setEdit("new");
            }}
          >
            <Plus size={15} />
            Add address
          </button>
        )}
      </div>
      {form ? (
        <form
          key={editing?.id ?? "new"}
          onSubmit={(e) => {
            e.preventDefault();
            const result = address.safeParse(
              Object.fromEntries(new FormData(e.currentTarget)),
            );
            if (!result.success) {
              setIssue(result.error.issues[0].message);
              return;
            }
            setIssue("");
            save.mutate(result.data);
          }}
        >
          <small>Jaipur delivery · Use fictional details for this demo.</small>
          <label>
            Address label
            <input
              name="label"
              placeholder="Home or work"
              defaultValue={editing?.label}
              required
              maxLength={40}
            />
          </label>
          <label>
            Recipient name
            <input
              name="recipient"
              required
              minLength={2}
              maxLength={80}
              defaultValue={editing?.recipient ?? user?.name}
            />
          </label>
          <label>
            Mobile number
            <input
              type="tel"
              inputMode="numeric"
              name="phone"
              maxLength={10}
              placeholder="10 digits"
              required
              defaultValue={editing?.phone ?? user?.phone}
            />
          </label>
          <label>
            House, building and street
            <input
              name="street"
              required
              minLength={4}
              maxLength={160}
              defaultValue={editing?.street}
            />
          </label>
          <label>
            Area in Jaipur
            <input
              name="area"
              required
              minLength={2}
              maxLength={80}
              defaultValue={editing?.area}
            />
          </label>
          <label>
            PIN code
            <input
              name="pin"
              inputMode="numeric"
              maxLength={6}
              placeholder="302…"
              required
              defaultValue={editing?.pin}
            />
          </label>
          <button disabled={save.isPending}>
            {save.isPending
              ? "Saving…"
              : choose
                ? "Save and use address"
                : "Save address"}
          </button>
          {(!choose || !!rows?.length) && (
            <button
              className="outline"
              type="button"
              disabled={save.isPending}
              onClick={() => {
                setEdit(null);
                setIssue("");
              }}
            >
              Cancel
            </button>
          )}
        </form>
      ) : (
        <div className="addressList">
          {!rows?.length && <p>Add an address for faster checkout.</p>}
          {rows?.map((a) => (
            <div
              key={a.id}
              className={selected === a.id ? "address selected" : "address"}
            >
              {a === standard && (rows?.length ?? 0) > 1 && (
                <span className="status">Default</span>
              )}
              <Destination value={a} />
              <div className="addressActions">
                {choose && (
                  <button
                    type="button"
                    aria-pressed={selected === a.id}
                    onClick={() => choose(a.id)}
                  >
                    {selected === a.id ? (
                      <>
                        <Check size={14} />
                        Selected
                      </>
                    ) : (
                      "Use address"
                    )}
                  </button>
                )}
                <button
                  type="button"
                  className="outline"
                  onClick={() => {
                    setIssue("");
                    setEdit(a);
                  }}
                >
                  Edit
                </button>
                {!choose && a !== standard && (
                  <button
                    type="button"
                    className="outline"
                    disabled={prefer.isPending}
                    onClick={() => prefer.mutate(a.id)}
                  >
                    Make default
                  </button>
                )}
                <Confirm
                  question={"Remove " + a.label + " from your saved addresses?"}
                  onConfirm={() => remove.mutate(a.id)}
                >
                  Remove
                </Confirm>
              </div>
            </div>
          ))}
        </div>
      )}
      {issue && <p role="alert">{issue}</p>}
    </div>
  );
}

export function useOrderEvents(userId?: string) {
  const cache = useQueryClient();
  const [connected, set] = useState(false);
  useEffect(() => {
    if (!userId) return;
    let socket: WebSocket;
    let retry: number | undefined;
    let wait = 1000;
    const connect = () => {
      socket = new WebSocket("/api/orders/events");
      socket.onmessage = ({ data }) => {
        if (data !== "refresh") return;
        wait = 1000;
        set(true);
        cache.invalidateQueries({ queryKey: ["myOrders", userId] });
      };
      // Also runs when a connection attempt fails. Orders are polled meanwhile.
      socket.onclose = () => {
        set(false);
        retry = window.setTimeout(connect, wait);
        wait = Math.min(wait * 2, 30000);
      };
    };
    connect();
    // Idle connections are dropped after a while.
    const alive = setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) socket.send("ping");
    }, 30000);
    return () => {
      clearInterval(alive);
      clearTimeout(retry);
      socket.onclose = null;
      socket.close();
      set(false);
    };
  }, [userId, cache]);
  return connected;
}

export function Tracking({ order }: { order: Order }) {
  const steps = [
    "Received",
    "Preparing",
    "Ready",
    ...(order.destination ? ["Out for delivery", "Delivered"] : ["Collected"]),
  ];
  const at = steps.indexOf(order.status);
  const when = order.updated ?? order.created;
  if (order.status === "Cancelled")
    return (
      <div className="tracking">
        Cancelled {formatStamp(when)}
        <div>
          {order.note === cancelledByCustomer
            ? "You cancelled this order."
            : order.note && "Reason: " + order.note}
        </div>
      </div>
    );
  if (at === steps.length - 1 || at === -1)
    return (
      <div className="tracking">
        {order.status} {formatStamp(when)}
      </div>
    );
  return (
    <div className="tracking" aria-live="polite">
      {at >= 0 && (
        <ol aria-label="Order progress">
          {steps.map((step, index) => (
            <li
              key={step}
              className={index <= at ? "done" : ""}
              aria-current={index === at ? "step" : undefined}
            >
              <i>{index <= at && <Check size={12} />}</i>
              {step === "Ready"
                ? order.destination
                  ? "Packed"
                  : "Ready for pickup"
                : step}
            </li>
          ))}
        </ol>
      )}
      <div>
        Updated at {formatClock(when)}
      </div>
    </div>
  );
}
