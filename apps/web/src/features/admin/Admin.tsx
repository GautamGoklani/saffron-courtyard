import { Select, DatePicker, Confirm } from "../../Controls";
import { Queue, useQueue, isOpen } from "./Queue";
import { SettingsForm } from "./SettingsForm";
import { BookingForm } from "./BookingForm";
import { PhotoField } from "./PhotoField";
import { signedOut } from "../../services/http";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  CalendarDays,
  ClipboardList,
  Settings,
  Utensils,
  ShoppingBag,
  LogOut,
  ArrowUpRight,
  Users,
} from "lucide-react";
import { photo } from "../menu/Menu";
import "./staff.css";
import { Calendar } from "./Calendar";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  bookingHistory,
  formatDate,
  formatTime,
  money,
  startsAt,
  type State,
  type Dish,
} from "../../../../../packages/shared";
import { login, logout, load, demo, change, csv } from "./admin.service";
const tabs = ["Bookings", "Orders", "Calendar", "Menu", "Settings"];
export function Admin() {
  const cache = useQueryClient();
  const navigate = useNavigate();
  // The tab and demo mode live in the address, so Reload and Back keep them.
  const [params, setParams] = useSearchParams();
  const orderDemo = params.get("preview") === "orders";
  const preview = params.has("preview");
  const tab =
    tabs.find((t) => t === params.get("tab")) ??
    (orderDemo ? "Orders" : "Bookings");
  const show = (name: string) =>
    setParams((old) => {
      const next = new URLSearchParams(old);
      next.set("tab", name);
      return next;
    });
  const [s, set] = useState<State>(),
    [adding, add] = useState(false),
    [view, choose] = useState("Open"),
    [date, pickDate] = useState(""),
    [edit, select] = useState<Dish>(),
    [busy, wait] = useState(false),
    [checking, check] = useState(true);
  useEffect(() => {
    if (preview) {
      set(demo());
      check(false);
      return;
    }
    set(undefined);
    check(true);
    load()
      .then(set)
      .catch(() => {})
      .finally(() => check(false));
  }, [preview]);
  const queue = useQueue(!!s, preview);
  function expire(e: unknown) {
    if (preview || !signedOut(e)) return false;
    set(undefined);
    select(undefined);
    cache.removeQueries({ queryKey: ["staffOrders"] });
    toast.error("Your staff session ended. Please sign in again.", {
      id: "expired",
    });
    return true;
  }
  useEffect(() => {
    if (s && queue.query.error) expire(queue.query.error);
  }, [queue.query.error]);
  function filter(value: string) {
    pickDate(value);
    choose(value ? "All" : "Open");
  }
  const [search, find] = useState("");
  const [visibility, limit] = useState("All");
  useEffect(() => {
    if (!s || busy || preview || edit || tab === "Settings") return;
    let current = true;
    const interval = setInterval(
      () =>
        load()
          .then((next) => {
            if (current) set(next);
          })
          .catch((e) => {
            if (current) expire(e);
          }),
      10000,
    );
    return () => {
      current = false;
      clearInterval(interval);
    };
  }, [!!s, preview, edit, tab, busy]);
  useEffect(() => {
    if (edit)
      document
        .querySelector(".dishEditor")
        ?.scrollIntoView({ block: "center" });
  }, [edit?.id]);
  if (checking) return <section>Checking session…</section>;
  if (!s)
    return (
      <section className="staffAccess">
        <small className="eyebrow">Staff access</small>
        <h1>Restaurant dashboard</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await login(
                String(new FormData(e.currentTarget).get("password")),
              );
              set(await load());
            } catch (e) {
              toast.error((e as Error).message);
            }
          }}
        >
          <label>
            Admin password
            <input type="password" name="password" required />
          </label>
          <button>Sign in</button>
          <button
            type="button"
            className="outline"
            onClick={() => setParams({ preview: "dashboard" })}
          >
            Explore demo dashboard
          </button>
        </form>
      </section>
    );
  const state: State = s;
  async function send(action: string, data: unknown) {
    wait(true);
    try {
      set(await change(state, action, data, preview));
      select(undefined);
      toast.success("Saved");
      if (!preview) cache.invalidateQueries();
      return true;
    } catch (e) {
      if (!expire(e)) toast.error((e as Error).message);
      return false;
    } finally {
      wait(false);
    }
  }
  const list = s.bookings
    .filter(
      (b) =>
        (!date || date === b.date) &&
        (view === "All" || (view === "Open") === (b.status === "Confirmed")),
    )
    // Open bookings run soonest first, then finished ones latest first.
    .sort((a, b) => {
      const open = (x: typeof a) => Number(x.status !== "Confirmed");
      const order = (a.date + a.time).localeCompare(b.date + b.time);
      return open(a) - open(b) || (open(a) ? -order : order);
    });
  const active = s.bookings.filter(
    (b) =>
      b.status === "Confirmed" &&
      startsAt(b) >= Date.now(),
  );
  const count = queue.tickets.filter(isOpen).length;
  const pages = [
    ["Bookings", ClipboardList],
    ["Orders", ShoppingBag],
    ["Calendar", CalendarDays],
    ["Menu", Utensils],
    ["Settings", Settings],
  ] as const;
  const menu = s.menu.filter(
    (d) =>
      (visibility === "All" || d.available === (visibility === "Available")) &&
      (d.name + " " + d.category)
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <section className="staff">
      <aside className="rail">
        <Link to="/" className="staffBrand">
          <img src="/logo.svg" alt="" />
          Saffron Courtyard
        </Link>
        <small>Staff workspace</small>
        <div className="staffTabs">
          {pages.map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => {
                select(undefined);
                add(false);
                show(name);
              }}
            >
              <Icon size={18} />
              {name}
              {name === "Orders" && count > 0 && <b>{count}</b>}
            </button>
          ))}
        </div>
        <Link to="/menu" target="_blank" rel="noreferrer">
          View menu <ArrowUpRight size={16} />
        </Link>
        <button
          className="exit"
          onClick={async () => {
            if (orderDemo) {
              navigate("/account");
              return;
            }
            if (!preview) await logout();
            queue.reset();
            cache.removeQueries({ queryKey: ["staffOrders"] });
            find("");
            limit("All");
            set(undefined);
            select(undefined);
            filter("");
            add(false);
            setParams({});
          }}
        >
          <LogOut size={16} /> {orderDemo ? "Back to account" : "Sign out"}
        </button>
      </aside>
      <div className="workspace">
        <div className="staffHeading">
          <div>
            <small>Restaurant management · Jaipur</small>
            <h2>Dashboard</h2>
          </div>
          <span className="status">
            {preview ? "Demo workspace" : "Staff access"}
          </span>
        </div>
        <div className="metrics">
          {(
            [
              [count, "Active orders", ShoppingBag, "Orders"],
              [active.length, "Upcoming bookings", CalendarDays, "Bookings"],
              [
                active.reduce((n, b) => n + b.guests, 0),
                "Expected guests",
                Users,
                "Calendar",
              ],
              [
                s.menu.filter((d) => d.available).length,
                "Available dishes",
                Utensils,
                "Menu",
              ],
            ] as const
          ).map(([value, label, Icon, target]) => (
            <button
              key={label}
              onClick={() => {
                show(target);
                select(undefined);
              }}
            >
              <Icon size={20} />
              <b>{value}</b>
              <span>{label}</span>
            </button>
          ))}
        </div>
        <fieldset disabled={busy} className="workPanel">
          <h3>
            {tab === "Orders"
              ? "Customer orders"
              : tab === "Menu"
                ? "Menu management"
                : tab === "Bookings"
                  ? "Table bookings"
                  : tab}
          </h3>
          {tab === "Orders" && <Queue queue={queue} />}

          {tab === "Calendar" && (
            <Calendar
              date={date}
              select={filter}
              bookings={s.bookings}
              closed={s.settings.closed}
            />
          )}
          {(tab === "Calendar" || tab === "Bookings") && (
            <>
              <div className="tools">
                <DatePicker
                  label="Filter by date"
                  value={date}
                  onChange={filter}
                />
                {date && (
                  <button className="outline" onClick={() => filter("")}>
                    Clear date
                  </button>
                )}
                <Select
                  label="Booking status"
                  value={view}
                  onChange={choose}
                  items={[
                    ["Open", "Open bookings"],
                    ["Finished", "Finished"],
                    ["All", "All bookings"],
                  ]}
                />
                <button
                  className="outline push"
                  disabled={!list.length}
                  onClick={() => csv(list)}
                >
                  Export CSV
                </button>
                <button onClick={() => add(true)}>Add booking</button>
              </div>
              {adding && (
                <BookingForm
                  state={s}
                  close={() => add(false)}
                  save={async (data) => {
                    if (await send("booking", data)) add(false);
                  }}
                />
              )}
              {view !== "Open" && (
                <p>Finished bookings are listed for {bookingHistory} days.</p>
              )}
              {!list.length && <p>No bookings found.</p>}
              {list.map((b) => (
                <article className="bookingRow" key={b.id}>
                  <div>
                    <b>{formatDate(b.date)}</b>
                    <div>{formatTime(b.time)}</div>
                  </div>
                  <div>
                    <b>
                      {b.name} · {b.guests} {b.guests === 1 ? "guest" : "guests"}
                    </b>
                    <div>
                      {[b.phone, b.email].filter(Boolean).join(" · ") ||
                        "No contact details"}
                    </div>
                    {b.notes && <p>{b.notes}</p>}
                  </div>
                  <span className={"status " + b.status}>{b.status}</span>
                  {b.status === "Confirmed" && (
                    <div className="row">
                      {(startsAt(b) <= Date.now()
                        ? ["Completed", "Cancelled"]
                        : ["Cancelled"]
                      ).map((status) => (
                        <Confirm
                          className={status === "Cancelled" ? "outline" : ""}
                          key={status}
                          question={
                            status === "Cancelled"
                              ? "Cancel " + b.name + "’s booking?"
                              : "Mark " + b.name + "’s booking as completed?"
                          }
                          onConfirm={() => send("status", { id: b.id, status })}
                        >
                          {status === "Cancelled" ? "Cancel" : "Complete"}
                        </Confirm>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </>
          )}
          {tab === "Menu" && (
            <>
              <p>
                {preview
                  ? "Demo changes stay in this dashboard. Sign in as staff to publish."
                  : "Saved changes appear on the public menu within five seconds."}
              </p>
              <div className="tools">
                <input
                  type="search"
                  aria-label="Find a dish"
                  placeholder="Dish or category"
                  value={search}
                  onChange={(e) => find(e.target.value)}
                />
                <Select
                  label="Visibility"
                  value={visibility}
                  onChange={limit}
                  items={["All", "Available", "Hidden"]}
                />
                <button
                  onClick={() =>
                    select({
                      id: crypto.randomUUID(),
                      name: "",
                      price: 100,
                      description: "",
                      photo: "",
                      available: true,
                      veg: true,
                      category: s.settings.categories[0],
                    })
                  }
                >
                  Add dish
                </button>
              </div>
              {edit && (
                <form
                  className="dishEditor"
                  key={edit.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    send("dish", {
                      ...edit,
                      ...Object.fromEntries(f),
                      price: Number(f.get("price")),
                      veg: f.has("veg"),
                      available: f.has("available"),
                    });
                  }}
                >
                  <label>
                    Name
                    <input required name="name" defaultValue={edit.name} />
                  </label>
                  <label>
                    Description
                    <textarea
                      required
                      name="description"
                      defaultValue={edit.description}
                    />
                  </label>
                  <label>
                    Price in ₹
                    <input
                      type="number"
                      name="price"
                      min="1"
                      defaultValue={edit.price}
                    />
                  </label>
                  <label>
                    Category
                    <Select
                      name="category"
                      label="Category"
                      initial={edit.category}
                      items={s.settings.categories}
                    />
                  </label>
                  <PhotoField dish={edit} preview={preview} />
                  <label className="check">
                    <input
                      type="checkbox"
                      name="veg"
                      defaultChecked={edit.veg}
                    />{" "}
                    Vegetarian
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      name="available"
                      defaultChecked={edit.available}
                    />{" "}
                    Available
                  </label>
                  <div className="formActions">
                    <button>Save dish</button>
                    <button
                      type="button"
                      className="outline"
                      onClick={() => select(undefined)}
                    >
                      Close editor
                    </button>
                  </div>
                </form>
              )}
              {!menu.length && <p>No dishes found.</p>}
              {menu.map((d) => (
                <article className="menuRow" key={d.id}>
                  <img src={photo(d)} alt="" />
                  <div>
                    <b>{d.name}</b>
                    <div>
                      {d.category} · {d.veg ? "Veg" : "Non-veg"}
                    </div>
                  </div>
                  <strong>{money(d.price)}</strong>
                  <span
                    className={"status " + (d.available ? "" : "Cancelled")}
                  >
                    {d.available ? "Available" : "Hidden"}
                  </span>
                  <div className="row">
                    <button
                      onClick={() => {
                        select(d);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="outline"
                      onClick={() =>
                        send("dish", { ...d, available: !d.available })
                      }
                    >
                      {d.available ? "Hide" : "Show"}
                    </button>
                    <Confirm
                      question={"Remove " + d.name + "?"}
                      detail="This can’t be undone. Hide the dish instead if it may return."
                      onConfirm={() => send("remove", d)}
                    >
                      Remove
                    </Confirm>
                  </div>
                </article>
              ))}
            </>
          )}
          {tab === "Settings" && (
            <SettingsForm
              settings={s.settings}
              save={(value) => send("settings", value)}
            />
          )}
        </fieldset>
      </div>
    </section>
  );
}
