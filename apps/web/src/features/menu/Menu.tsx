import { Select } from "../../Controls";
import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useNavigationType,
  useSearchParams,
} from "react-router-dom";
import { Heart, Search, ArrowRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { useMenu } from "./menu.service";
import { useSaved } from "./saved.service";
import { useCart } from "../orders/cart";
import { useInfo } from "../../services/info";
import {
  dishes,
  money,
  uploadPath,
  type Dish,
} from "../../../../../packages/shared";
// Match original dishes by id, so renaming one keeps its picture.
const originals = new Map(dishes.map((d) => [d.id, d.photo]));
export const photo = (d: Dish) => {
  const file = d.photo || originals.get(d.id) || "kitchen";
  return file.startsWith(uploadPath) ? file : "/" + file + ".webp";
};
/** Where "Back to menu" returns, including any filters. */
export const lastMenu = { search: "" };

export function useAdd() {
  const { cart, update } = useCart();
  const navigate = useNavigate();
  const inCart = (id: string) =>
    cart.items.find((i) => i.id === id)?.quantity ?? 0;
  return {
    inCart,
    full: (id: string) =>
      inCart(id) >= 20 || (!inCart(id) && cart.items.length >= 50),
    add: (d: Dish, quantity = 1) => {
      update({ id: d.id, quantity: inCart(d.id) + quantity, price: d.price });
      toast.success(quantity + " × " + d.name + " added", {
        id: "added",
        action: { label: "View cart", onClick: () => navigate("/cart") },
      });
    },
  };
}
export function Cards({ items }: { items: Dish[] }) {
  const { saved, toggle } = useSaved();
  const { sample } = useMenu(false);
  const { add, inCart, full } = useAdd();
  return (
    <div className="cards">
      {items.map((d) => (
        <article className="dish" key={d.id}>
          <Link className="dishOpen" to={"/menu/" + d.id}>
            <span className="crop">
              <img loading="lazy" alt="" src={photo(d)} />
            </span>
            <span className="kind">
              <i className={d.veg ? "veg" : ""} />
              {d.veg ? "Vegetarian" : "Non-vegetarian"} · {d.category}
            </span>
            <span className="dishName">
              {d.name}
              <strong>{money(d.price)}</strong>
            </span>
            <span className="description">{d.description}</span>
          </Link>
          <div className="cardActions">
            <button
              className="outline"
              aria-label={"Add " + d.name + " to cart"}
              disabled={sample || full(d.id)}
              onClick={() => add(d)}
            >
              <Plus size={16} /> Add
            </button>
            {inCart(d.id) > 0 && <span>{inCart(d.id)} in cart</span>}
          </div>
          <button
            className="heart"
            aria-pressed={saved.includes(d.id)}
            aria-label={"Save " + d.name}
            onClick={() => toggle(d.id)}
          >
            <Heart
              size={18}
              fill={saved.includes(d.id) ? "currentColor" : "none"}
            />
          </button>
        </article>
      ))}
    </div>
  );
}
type Filters = { category: string; veg: boolean; sort: string; q: string };
const readFilters = (params: URLSearchParams): Filters => ({
  category: params.get("category") ?? "All",
  veg: params.get("veg") === "1",
  sort: params.get("sort") ?? "popular",
  q: params.get("q") ?? "",
});
export function Menu() {
  const { items, sample, loading } = useMenu();
  const { categories } = useInfo();
  const [params, setParams] = useSearchParams();
  const type = useNavigationType();
  const only = params.get("saved") === "1";
  // Filters respond at once and are copied to the address, so Back and Reload
  // keep them. Links and Back change the address first, so read those in.
  const [filters, set] = useState(() => readFilters(params));
  const { category: tab, veg, sort, q: search } = filters;
  useEffect(() => {
    if (type !== "REPLACE") set(readFilters(params));
    lastMenu.search = params.size ? "?" + params : "";
  }, [params]);
  function filter(patch: Partial<Filters>) {
    const next = { ...filters, ...patch };
    set(next);
    const address = new URLSearchParams();
    if (only) address.set("saved", "1");
    if (next.category !== "All") address.set("category", next.category);
    if (next.veg) address.set("veg", "1");
    if (next.sort !== "popular") address.set("sort", next.sort);
    if (next.q.trim()) address.set("q", next.q.trim());
    setParams(address, { replace: true });
  }
  const { saved } = useSaved();
  const offered = [...new Set(items.map((d) => d.category))].sort(
    (a, b) => categories.indexOf(a) - categories.indexOf(b),
  );
  const category = offered.includes(tab) ? tab : "All";
  const favourites = items.filter((d) => saved.includes(d.id));
  const list = (only ? favourites : items).filter(
    (d) =>
      (category === "All" || category === d.category) &&
      (!veg || d.veg) &&
      (d.name + " " + d.description)
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  if (sort !== "popular")
    list.sort((a, b) => (a.price - b.price) * (sort === "asc" ? 1 : -1));
  function show(savedOnly: boolean) {
    set(readFilters(new URLSearchParams()));
    setParams(savedOnly ? { saved: "1" } : {});
  }
  return (
    <section className="menuPage">
      <small className="eyebrow">From the kitchen</small>
      <h1>{only ? "Saved dishes" : "Our menu"}</h1>
      <div className="filters">
        <label className="search">
          <Search size={19} />
          <input
            type="search"
            aria-label="Search dishes"
            placeholder="Search dishes"
            value={search}
            onChange={(e) => filter({ q: e.target.value })}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={veg}
            onChange={() => filter({ veg: !veg })}
          />{" "}
          Vegetarian only
        </label>
        <Select
          label="Sort dishes"
          items={[
            ["popular", "Chef’s order"],
            ["asc", "Price · low to high"],
            ["desc", "Price · high to low"],
          ]}
          value={sort}
          onChange={(v) => filter({ sort: v })}
        />
        <button
          className={only ? "" : "outline"}
          onClick={() => show(!only)}
        >
          <Heart size={16} />
          {only ? "Show all dishes" : "Saved (" + favourites.length + ")"}
        </button>
      </div>
      <div className="row chips">
        {["All", ...offered].map((t) => (
          <button
            key={t}
            aria-pressed={t === category}
            className={t === category ? "" : "outline"}
            onClick={() => filter({ category: t })}
          >
            {t}
          </button>
        ))}
      </div>
      {only && !!favourites.length && (
        <div className="estimate">
          <span>
            One of each saved dish ·{" "}
            <strong>
              {money(favourites.reduce((sum, d) => sum + d.price, 0))}
            </strong>
          </span>
          <Link className="under" to="/reserve">
            Reserve a table <ArrowRight size={16} />
          </Link>
        </div>
      )}
      {sample && <p>Sample menu · Live updates unavailable</p>}
      {loading && <p>Loading menu…</p>}
      {!loading && !list.length && (
        <div className="empty">
          <h3>
            {only && !favourites.length
              ? "Save dishes using the heart on each photo."
              : "No matching dishes"}
          </h3>
          <button onClick={() => show(false)}>See full menu</button>
        </div>
      )}
      <Cards items={list} />
      {!!list.length && <p className="taxNote">Prices include taxes.</p>}
    </section>
  );
}
