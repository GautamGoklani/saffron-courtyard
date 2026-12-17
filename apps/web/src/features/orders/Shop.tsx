import { AddressBook, Destination, Tracking, useOrderEvents } from "./Delivery";
import { Profile, Favorites, Visits, OrderActions } from "./AccountPanels";
import { useAccount, type User } from "./customer";
import { adopt } from "./guest";
import { stretch } from "../../services/password";
import { Store, Truck } from "lucide-react";
import { useState, useEffect } from "react";
import {
  Link,
  useParams,
  useNavigate,
  useLocation,
  useSearchParams,
} from "react-router-dom";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import {
  Heart,
  ShoppingBag,
  ArrowLeft,
  Minus,
  Plus,
  Trash2,
  UtensilsCrossed,
  ReceiptText,
} from "lucide-react";
import { toast } from "sonner";
import { useMenu } from "../menu/menu.service";
import { useSaved } from "../menu/saved.service";
import { photo, lastMenu, useAdd } from "../menu/Menu";
import { useCart } from "./cart";
import { api } from "../../services/http";
import { useInfo, useNow } from "../../services/info";
import { Confirm } from "../../Controls";
import { Empty, useTitle } from "../../Empty";
import {
  closedMessage,
  formatClock,
  formatStamp,
  isOpen,
  money,
} from "../../../../../packages/shared";
import {
  transitions,
  type Contact,
  type Order,
} from "../../../../../packages/shared/orders";

function Quantity({
  value,
  change,
  max = 20,
}: {
  value: number;
  change: (n: number) => void;
  max?: number;
}) {
  return (
    <div className="quantity">
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={value <= 1}
        onClick={() => change(value - 1)}
      >
        <Minus size={16} />
      </button>
      <output>{value}</output>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={value >= max}
        onClick={() => change(value + 1)}
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
const Back = () => (
  <Link className="under" to={"/menu" + lastMenu.search}>
    <ArrowLeft size={16} /> Back to menu
  </Link>
);
export function DishPage() {
  const { id } = useParams();
  const { items, loading, sample } = useMenu();
  const dish = items.find((i) => i.id === id);
  const { saved, toggle } = useSaved();
  const { add, inCart, full } = useAdd();
  const [count, set] = useState(1);
  useTitle(dish?.name ?? (loading ? "Dish" : "Dish unavailable"));
  if (loading) return <section>Loading dish…</section>;
  if (!dish)
    return (
      <section>
        <Empty
          icon={UtensilsCrossed}
          title="This dish is unavailable"
          action={
            <Link className="btn" to="/menu">
              Browse menu
            </Link>
          }
        >
          It may be sold out or no longer on our menu.
        </Empty>
      </section>
    );
  const existing = inCart(dish.id);
  const liked = saved.includes(dish.id);
  return (
    <section className="shop">
      <Back />
      <div className="product">
        <img src={photo(dish)} alt={dish.name} />
        <div>
          <small className="eyebrow">
            {dish.category} · {dish.veg ? "Vegetarian" : "Non-vegetarian"}
          </small>
          <h1>{dish.name}</h1>
          <strong className="price">{money(dish.price)}</strong>
          <p>{dish.description}</p>
          <div className="row">
            {existing < 20 && (
              <>
                <Quantity
                  value={Math.min(count, 20 - existing)}
                  change={set}
                  max={20 - existing}
                />
                <button
                  disabled={sample || full(dish.id)}
                  onClick={() => {
                    add(dish, Math.min(count, 20 - existing));
                    set(1);
                  }}
                >
                  <ShoppingBag size={18} /> Add to cart ·{" "}
                  {money(dish.price * Math.min(count, 20 - existing))}
                </button>
              </>
            )}
            <button
              className="outline"
              aria-pressed={liked}
              onClick={() => toggle(dish.id)}
            >
              <Heart size={16} fill={liked ? "currentColor" : "none"} />
              {liked ? "Saved" : "Save dish"}
            </button>
          </div>
          {existing > 0 && (
            <p>
              {existing === 20
                ? "20 in your cart, the most per order. "
                : existing + " in your cart. "}
              <Link className="inlineLink" to="/cart">
                View cart
              </Link>
            </p>
          )}
          <p>
            {sample
              ? "Sample menu · Ordering is offline."
              : "Pickup in C-Scheme or delivery in Jaipur. Prices include taxes."}
          </p>
          <Link className="under" to="/reserve">
            Reserve a table
          </Link>
        </div>
      </div>
    </section>
  );
}

function Access({ checkout = false }: { checkout?: boolean }) {
  const [register, set] = useState(false);
  const cache = useQueryClient();
  const auth = useMutation({
    mutationFn: async (data: FormData | "demo") => {
      if (data === "demo") return adopt(await api<User>("account/demo", {}));
      const { password, ...details } = Object.fromEntries(data);
      const key = await stretch(String(details.email), String(password));
      return adopt(
        await api<User>("account/" + (register ? "register" : "login"), {
          ...details,
          key,
        }),
      );
    },
    onSuccess: (user) => {
      cache.removeQueries({ queryKey: ["myOrders"] });
      cache.setQueryData(["account"], user);
    },
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        auth.mutate(new FormData(e.currentTarget));
      }}
    >
      <h3>
        {register
          ? "Create account"
          : checkout
            ? "Sign in to order"
            : "Sign in"}
      </h3>
      {!register && (
        <>
          <button
            type="button"
            disabled={auth.isPending}
            onClick={() => auth.mutate("demo")}
          >
            Try as demo customer
          </button>
          <div className="divider">or sign in with email</div>
        </>
      )}
      {register && (
        <>
          <label>
            Full name
            <input
              name="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={80}
            />
          </label>
          <label>
            Mobile number (optional)
            <input
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              pattern="[6-9][0-9]{9}"
              title="Enter a 10-digit Indian mobile number"
              maxLength={10}
            />
          </label>
        </>
      )}
      <label>
        Email address
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
        />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          required
          minLength={10}
          maxLength={128}
        />
      </label>
      <small>
        {register
          ? "Use sample details and a unique password of at least 10 characters."
          : "A demo account lasts until you sign out."}
      </small>
      {auth.error && <strong role="alert">{auth.error.message}</strong>}
      <button disabled={auth.isPending}>
        {register ? "Create account" : "Sign in"}
      </button>
      <button
        disabled={auth.isPending}
        type="button"
        className="textButton"
        onClick={() => {
          set(!register);
          auth.reset();
        }}
      >
        {register ? "Already registered? Sign in" : "New here? Create account"}
      </button>
    </form>
  );
}

function PickupContact({
  user,
  submit,
}: {
  user: User;
  submit: (contact: Contact) => void;
}) {
  return (
    <form
      id="pickup"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        submit({
          name: String(data.get("name")),
          phone: String(data.get("phone")),
        });
      }}
    >
      <label>
        Name for pickup
        <input
          name="name"
          autoComplete="name"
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
          autoComplete="tel-national"
          required
          pattern="[6-9][0-9]{9}"
          title="Enter a 10-digit Indian mobile number"
          maxLength={10}
          placeholder="10 digits"
          defaultValue={user.phone}
        />
      </label>
      <small>We call only if there is a problem with your order.</small>
    </form>
  );
}
export function CartPage() {
  const { cart, choice, choose, update, clear } = useCart();
  const { items, loading, sample } = useMenu();
  const account = useAccount();
  const info = useInfo();
  const open = isOpen(info, useNow());
  const cache = useQueryClient();
  const navigate = useNavigate();
  const { method, addressId } = choice;
  const delivery = method === "delivery";
  const submit = useMutation({
    mutationFn: (contact?: Contact) =>
      api<Order>("orders", {
        ...cart,
        method,
        ...(delivery ? { addressId } : { contact }),
      }),
    onSuccess: (order) => {
      clear();
      cache.invalidateQueries({ queryKey: ["myOrders"] });
      cache.invalidateQueries({ queryKey: ["account"] });
      navigate("/account", { replace: true, state: { placed: order.id } });
    },
    onError: () => {
      cache.invalidateQueries({ queryKey: ["menu"] });
      cache.invalidateQueries({ queryKey: ["info"] });
      account.refetch();
    },
  });
  if (!cart.items.length)
    return (
      <section>
        <Empty
          icon={ShoppingBag}
          title="Your cart is empty"
          action={
            <Link className="btn" to="/menu">
              Browse menu
            </Link>
          }
        >
          Add a few dishes and they will appear here, ready for pickup or
          delivery.
        </Empty>
      </section>
    );
  if (loading) return <section>Loading cart…</section>;
  const rows = cart.items.map((line) => ({
    line,
    dish: items.find((d) => d.id === line.id),
  }));
  const changed = rows.some(({ line, dish }) => dish?.price !== line.price);
  const total = rows.reduce(
    (sum, { line, dish }) => sum + (dish?.price ?? 0) * line.quantity,
    0,
  );
  return (
    <section className="shop">
      <Back />
      <h1>Your cart</h1>
      <div className="checkout">
        <fieldset disabled={submit.isPending}>
          {rows.map(({ line, dish }) => (
            <article className="cartLine" key={line.id}>
              {dish && <img src={photo(dish)} alt="" />}
              <div className="lineName">
                {dish ? (
                  <Link to={"/menu/" + dish.id}>{dish.name}</Link>
                ) : (
                  "Unavailable dish"
                )}
                {dish && <div>{money(dish.price)} each</div>}
                {dish && dish.price !== line.price && (
                  <button
                    onClick={() => update({ ...line, price: dish.price })}
                  >
                    Accept new price · was {money(line.price)}
                  </button>
                )}
              </div>
              {dish && (
                <>
                  <Quantity
                    value={line.quantity}
                    change={(quantity) => update({ ...line, quantity })}
                  />
                  <strong>{money(dish.price * line.quantity)}</strong>
                </>
              )}
              <button
                className="outline"
                aria-label={"Remove " + (dish?.name ?? "unavailable dish")}
                onClick={() => update({ ...line, quantity: 0 })}
              >
                <Trash2 size={16} />
              </button>
            </article>
          ))}
          <Link className="under addMore" to={"/menu" + lastMenu.search}>
            Add more dishes
          </Link>
        </fieldset>
        <aside className="receipt">
          <small className="eyebrow">How would you like your order?</small>
          <div className="method">
            <button
              disabled={submit.isPending}
              aria-pressed={!delivery}
              onClick={() => choose({ method: "pickup" })}
            >
              <Store size={17} />
              Pickup
            </button>
            <button
              disabled={submit.isPending}
              aria-pressed={delivery}
              onClick={() => choose({ method: "delivery" })}
            >
              <Truck size={17} />
              Delivery
            </button>
          </div>
          <h3>
            Order total <strong>{money(total)}</strong>
          </h3>
          <p>
            {delivery
              ? "Free delivery in Jaipur, in about " +
                info.prep.delivery +
                " minutes. Pay on delivery."
              : "Ready at C-Scheme, Jaipur in about " +
                info.prep.pickup +
                " minutes. Pay at pickup."}{" "}
            Prices include taxes. This is a demo, so no payment is taken.
          </p>
          {!open && (
            <p className="notice" role="status">
              {closedMessage(info)} Your cart will be kept in this tab.
            </p>
          )}
          {sample ? (
            <strong>Ordering is offline.</strong>
          ) : changed ? (
            <strong>
              Accept updated prices or remove unavailable dishes to continue.
            </strong>
          ) : account.isPending ? (
            "Checking account…"
          ) : account.error ? (
            <strong>{account.error.message}</strong>
          ) : !account.data ? (
            <Access checkout />
          ) : (
            <>
              <p>
                Ordering as{" "}
                <Link className="inlineLink" to="/account">
                  {account.data.demo ? "Demo customer" : account.data.email}
                </Link>
              </p>
              <fieldset disabled={submit.isPending}>
                {delivery ? (
                  <AddressBook
                    key={account.data.id}
                    userId={account.data.id}
                    selected={addressId}
                    choose={(id) => choose({ addressId: id })}
                  />
                ) : (
                  <PickupContact
                    key={account.data.id}
                    user={account.data}
                    submit={(contact) => submit.mutate(contact)}
                  />
                )}
              </fieldset>
              <button
                type={delivery ? "button" : "submit"}
                form={delivery ? undefined : "pickup"}
                disabled={
                  !open || submit.isPending || (delivery && !addressId)
                }
                onClick={delivery ? () => submit.mutate(undefined) : undefined}
              >
                {submit.isPending
                  ? "Placing order…"
                  : "Place " + method + " order · " + money(total)}
              </button>
              {submit.error && <p role="alert">{submit.error.message}</p>}
            </>
          )}
        </aside>
      </div>
    </section>
  );
}

export function Account() {
  const { state } = useLocation();
  const account = useAccount();
  const cache = useQueryClient();
  const { clear } = useCart();
  const user = account.data;
  const live = useOrderEvents(user?.id);
  const [params, tab] = useSearchParams();
  const tabs = [
    "Orders",
    "Addresses",
    "Saved dishes",
    "Reservations",
    "Profile",
  ];
  const active = tabs.find((t) => t === params.get("tab")) ?? "Orders";
  const logout = useMutation({
    mutationFn: () => api("account/logout", {}),
    onSuccess: () => {
      clear();
      cache.setQueryData(["account"], null);
      cache.removeQueries({ queryKey: ["myOrders"] });
    },
    onError: (e) => toast.error(e.message),
  });
  const history = useQuery({
    queryKey: ["myOrders", user?.id],
    queryFn: () => api<Order[]>("orders"),
    enabled: !!user,
    refetchInterval: live ? 60000 : 5000,
    retry: false,
  });
  useEffect(() => {
    if (history.error) cache.invalidateQueries({ queryKey: ["account"] });
  }, [history.error, cache]);
  return (
    <section className={user ? "shop customerArea" : "shop"}>
      <small className="eyebrow">
        {user?.demo ? "Demo customer" : "My account"}
      </small>
      <h1>
        {user
          ? user.name
            ? "Hello, " + user.name.split(" ")[0]
            : "My account"
          : "Welcome"}
      </h1>
      {account.isPending ? (
        "Checking account…"
      ) : account.error ? (
        <p>{account.error.message}</p>
      ) : !user ? (
        <Access />
      ) : (
        <>
          <div className="row customerActions">
            {user.demo ? (
              <Confirm
                question="Leave this demo account?"
                detail="You won’t be able to return to its orders, addresses or reservations. Your cart will also be emptied."
                confirmLabel="Leave demo"
                onConfirm={() => logout.mutate()}
              >
                Sign out
              </Confirm>
            ) : (
              <button className="outline" onClick={() => logout.mutate()}>
                Sign out
              </button>
            )}
            <Link className="btn" to="/menu">
              Browse menu
            </Link>
          </div>
          <div className="accountTabs">
            {tabs.map((t) => (
              <button
                key={t}
                aria-pressed={active === t}
                onClick={() => tab(t === "Orders" ? {} : { tab: t })}
              >
                {t}
              </button>
            ))}
          </div>
          {active === "Addresses" ? (
            <AddressBook key={user.id} userId={user.id} />
          ) : active === "Profile" ? (
            <Profile user={user} />
          ) : active === "Saved dishes" ? (
            <Favorites user={user} />
          ) : active === "Reservations" ? (
            <Visits user={user} />
          ) : (
            <>
              <div className="ordersHeading">
                <h3>My orders</h3>
                {user.demo && !!history.data?.length && (
                  <Link className="under" to="/admin?preview=orders">
                    Open demo queue
                  </Link>
                )}
                <span className={live ? "connected" : ""}>
                  {live ? "Live updates" : "Refreshing automatically"}
                </span>
              </div>
              {history.isPending ? (
                "Loading orders…"
              ) : history.error ? (
                <p>{history.error.message}</p>
              ) : history.data.length === 0 ? (
                <div className="panelEmpty">
                  <ReceiptText size={24} />
                  <p>No orders yet. Your first one will appear here.</p>
                </div>
              ) : (
                <div className="tickets">
                  {history.data.map((order) => (
                    <div key={order.id}>
                      {state?.placed === order.id && (
                        <p className="orderNotice" role="status">
                          <b>Order placed</b>
                          <span>We’ll update this page as it progresses.</span>
                        </p>
                      )}
                      <OrderCard order={order} track />
                      <OrderActions order={order} />
                    </div>
                  ))}
                </div>
              )}
              {user.demo && (
                <p className="demoHint">
                  Use the demo queue to update an order and follow its progress
                  here. Signing out ends access to this demo account.
                </p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}

export function OrderCard({
  order,
  track,
}: {
  order: Order & { email?: string };
  track?: boolean;
}) {
  const now = useNow();
  const active = transitions(order).length > 0;
  return (
    <div>
      <div className="ticketHead">
        <b>#{order.id.slice(0, 8)}</b>
        <span className={"status " + order.status.replaceAll(" ", "")}>
          {order.status}
        </span>
      </div>
      <small>
        {formatStamp(order.created)} ·{" "}
        {order.destination ? "Delivery" : "Pickup"}
      </small>
      {active && order.due && (track ? order.status !== "Ready" || order.destination : true) && (
        <p className="eta">
          {!track
            ? "Due " + formatClock(order.due)
            : Date.parse(order.due) < now
              ? "Running a little late. Thanks for your patience."
              : (order.destination ? "Arriving around " : "Ready around ") +
                formatClock(order.due)}
        </p>
      )}
      {track && <Tracking order={order} />}
      {!track && order.note && <p>{order.note}</p>}
      {order.destination && <Destination value={order.destination} />}
      {!track && order.contact && !order.destination && (
        <p className="contactLine">
          <b>{order.contact.name}</b>
          {order.contact.phone && (
            <a href={"tel:+91" + order.contact.phone}>{order.contact.phone}</a>
          )}
        </p>
      )}
      {order.email && (
        <p>
          {order.email.endsWith("@demo.courtyard.test")
            ? "Demo guest " + order.email.slice(6, 12)
            : order.email}
        </p>
      )}
      <ul>
        {order.items.map((i) => (
          <li key={i.id}>
            <span>
              {i.quantity} × {i.name}
            </span>
            <b>{money(i.price * i.quantity)}</b>
          </li>
        ))}
      </ul>
      <strong>Total {money(order.total)}</strong>
    </div>
  );
}
