import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Heart } from "lucide-react";
import { formatDate, formatTime } from "../../../../../packages/shared";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api } from "../../services/http";
import type { User } from "./customer";
import type { Booking } from "../../../../../packages/shared";
import type { Order } from "../../../../../packages/shared/orders";
import { useCart } from "./cart";
import { useMenu } from "../menu/menu.service";
import { Cards } from "../menu/Menu";
import { Confirm } from "../../Controls";

export function Profile({ user }: { user: User }) {
  const cache = useQueryClient();
  const save = useMutation({
    mutationFn: (data: FormData) =>
      api<User>("account/profile", Object.fromEntries(data)),
    onSuccess: (next) => {
      cache.setQueryData(["account"], next);
      toast.success("Profile saved");
    },
  });
  return (
    <form
      className="profile"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(new FormData(e.currentTarget));
      }}
    >
      <h3>Personal details</h3>
      <label>
        Full name
        <input
          name="name"
          required
          minLength={2}
          maxLength={80}
          defaultValue={user.name}
        />
      </label>
      <label>
        Mobile number
        <input
          name="phone"
          type="tel"
          inputMode="numeric"
          pattern="[6-9][0-9]{9}"
          title="Enter a 10-digit Indian mobile number"
          maxLength={10}
          defaultValue={user.phone}
        />
      </label>
      <p>{user.demo ? "Demo account" : user.email}</p>
      {save.error && <strong role="alert">{save.error.message}</strong>}
      <button disabled={save.isPending}>Save profile</button>
    </form>
  );
}
export function Visits({ user }: { user: User }) {
  const visits = useQuery({
    queryKey: ["myVisits", user.id],
    queryFn: () => api<Booking[]>("account/bookings"),
    gcTime: 0,
  });
  return (
    <div>
      <Link className="btn" to="/reserve">
        Book a table
      </Link>
      {visits.isPending ? (
        <p>Loading reservations…</p>
      ) : visits.error ? (
        <p>{visits.error.message}</p>
      ) : !visits.data.length ? (
        <div className="panelEmpty">
          <CalendarDays size={24} />
          <p>Your reservations will appear here.</p>
        </div>
      ) : (
        visits.data.map((b) => (
          <article className="visitCard" key={b.id}>
            <div>
              <b>
                {formatDate(b.date)} · {formatTime(b.time)}
              </b>
              <div>
                Table for {b.guests} · {b.name}
              </div>
            </div>
            <span className={"status " + b.status}>{b.status}</span>
            <Link className="under" to={"/manage/" + b.id}>
              {b.status === "Confirmed" ? "Manage booking" : "View details"}
            </Link>
          </article>
        ))
      )}
    </div>
  );
}
export function Favorites({ user }: { user: User }) {
  const { items, loading } = useMenu();
  const saved = items.filter((d) => user.saved.includes(d.id));
  return loading ? (
    <p>Loading dishes…</p>
  ) : saved.length ? (
    <Cards items={saved} />
  ) : (
    <div className="panelEmpty">
      <Heart size={24} />
      <p>Tap the heart on a dish to save it here.</p>
    </div>
  );
}
export function OrderActions({ order }: { order: Order }) {
  const { reorder, choose } = useCart();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const cancel = useMutation({
    mutationFn: () => api("orders/cancel", { id: order.id }),
    onSettled: () => cache.invalidateQueries({ queryKey: ["myOrders"] }),
    onError: (e) => toast.error(e.message),
  });
  const again = useMutation({
    mutationFn: async () => {
      const items =
        await api<import("../../../../../packages/shared").Dish[]>("menu");
      const rows = order.items.flatMap((line) => {
        const dish = items.find((d) => d.id === line.id);
        return dish
          ? [{ id: dish.id, price: dish.price, quantity: line.quantity }]
          : [];
      });
      if (!rows.length) throw Error("These dishes are no longer available.");
      if (!reorder(rows))
        throw Error("Your cart is full. Adjust the quantities first.");
      if (rows.length !== order.items.length)
        toast.info("Unavailable dishes were skipped.");
      choose({
        method: order.destination ? "delivery" : "pickup",
        addressId: order.destination?.id ?? "",
      });
      navigate("/cart");
    },
    onError: (e) => toast.error(e.message),
  });
  if (order.status === "Received")
    return (
      <Confirm
        question="Cancel this order before preparation starts?"
        onConfirm={() => cancel.mutate()}
      >
        Cancel order
      </Confirm>
    );
  if (!["Cancelled", "Delivered", "Collected"].includes(order.status))
    return null;
  return (
    <button
      className="outline"
      disabled={again.isPending}
      onClick={() => again.mutate()}
    >
      Order again
    </button>
  );
}
