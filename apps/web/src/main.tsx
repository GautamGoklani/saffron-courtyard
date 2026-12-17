import { CartProvider, useCart } from "./features/orders/cart";
import { UserRound, ShoppingBag } from "lucide-react";

import { Heart, CalendarDays } from "lucide-react";
import { useSaved } from "./features/menu/saved.service";
import { animate } from "motion/mini";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  NavLink,
  Link,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { Menu as Bars, X, ArrowUpRight, Compass } from "lucide-react";
import { useState, useEffect, useLayoutEffect } from "react";
import { Home } from "./features/home/Home";
import { About } from "./features/about/About";
import { Menu } from "./features/menu/Menu";
import { useMenu } from "./features/menu/menu.service";
import { useInfo, maps } from "./services/info";
import { Empty, useTitle } from "./Empty";
import { describeHours } from "../../../packages/shared";
import { Gallery } from "./features/gallery/Gallery";
import { Contact } from "./features/contact/Contact";
import { Reserve, Manage } from "./features/reservations/Reserve";
import { Suspense, lazy } from "react";
const shop = () => import("./features/orders/Shop");
const Account = lazy(() => shop().then((m) => ({ default: m.Account })));
const CartPage = lazy(() => shop().then((m) => ({ default: m.CartPage })));
const DishPage = lazy(() => shop().then((m) => ({ default: m.DishPage })));
const Admin = lazy(() =>
  import("./features/admin/Admin").then((m) => ({ default: m.Admin })),
);
import "./style.css";
import "./design.css";
import "./features/orders/shop.css";
// Dish, booking and missing pages set their own titles.
const titles: Record<string, string> = {
  "/menu": "Menu",
  "/about": "About",
  "/gallery": "Gallery",
  "/contact": "Contact",
  "/reserve": "Reserve a table",
  "/cart": "Your cart",
  "/account": "My account",
  "/admin": "Staff dashboard",
};
history.scrollRestoration = "manual";
const positions = new Map<string, number>();
/** New pages open at the top. Back and Forward return to where you were. */
function useScroll() {
  const { key, pathname } = useLocation();
  const type = useNavigationType();
  const [last, remember] = useState(pathname);
  useLayoutEffect(() => {
    if (type === "POP") window.scrollTo(0, positions.get(key) ?? 0);
    else if (type === "PUSH" || last !== pathname) window.scrollTo(0, 0);
    remember(pathname);
    const track = () => positions.set(key, window.scrollY);
    window.addEventListener("scroll", track, { passive: true });
    return () => window.removeEventListener("scroll", track);
  }, [key]);
}
function NotFound() {
  useTitle("Page not found");
  return (
    <section>
      <Empty
        icon={Compass}
        title="Page not found"
        action={
          <>
            <Link className="btn" to="/">
              Return home
            </Link>
            <Link className="btn outline" to="/menu">
              Browse menu
            </Link>
          </>
        }
      >
        The address may be mistyped, or the page may have moved.
      </Empty>
    </section>
  );
}
function Layout() {
  useScroll();
  const { hours } = useInfo();
  const { items: dishes } = useMenu(false);
  const [open, set] = useState(false);
  const { cart } = useCart();
  const count = cart.items.reduce((sum, i) => sum + i.quantity, 0);
  const { saved } = useSaved();
  // Leave out saved dishes that staff have since hidden or removed.
  const favourites = dishes.filter((d) => saved.includes(d.id)).length;
  const { pathname, search } = useLocation();
  useEffect(() => {
    if (pathname === "/") document.title = "Saffron Courtyard | Jaipur";
    else if (titles[pathname])
      document.title =
        (pathname === "/menu" && new URLSearchParams(search).get("saved")
          ? "Saved dishes"
          : titles[pathname]) + " | Saffron Courtyard";
  }, [pathname, search]);
  useEffect(() => {
    set(false);
    const outside = (e: PointerEvent) => {
      if (
        e.target instanceof Element &&
        !e.target.closest("#navigation, .burger")
      )
        set(false);
    };
    document.addEventListener("pointerdown", outside);

    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") set(false);
    };
    window.addEventListener("keydown", escape);
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          animate(
            entry.target as HTMLElement,
            {
              opacity: [0.35, 1],
              transform: ["translateY(18px)", "translateY(0px)"],
            },
            { duration: 0.55, ease: "easeOut" },
          );
        }
    });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      document
        .querySelectorAll("main section:not(.stage), .dish")
        .forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", escape);
    };
  }, [pathname]);
  return (
    <>
      <header className={pathname === "/" ? "overlay" : ""}>
        <Link className="brand" to="/">
          <img src="/logo.svg" alt="" />
          <span>
            Saffron<b>COURTYARD</b>
          </span>
        </Link>
        <nav
          id="navigation"
          onClick={() => set(false)}
          className={open ? "open" : ""}
        >
          {["Home", "Menu", "About", "Gallery", "Contact"].map((t) => (
            <NavLink key={t} to={t === "Home" ? "/" : "/" + t.toLowerCase()}>
              {t}
            </NavLink>
          ))}
          <NavLink className="compactReserve" to="/reserve">
            Reserve a table
          </NavLink>
        </nav>
        <Link
          className="savedLink"
          aria-label={"Saved dishes, " + favourites}
          to="/menu?saved=1"
        >
          <Heart size={20} />
          {favourites > 0 && <b>{favourites}</b>}
        </Link>
        <Link className="savedLink" aria-label="My account" to="/account">
          <UserRound size={20} />
        </Link>
        <Link className="savedLink" aria-label={"Cart, " + count} to="/cart">
          <ShoppingBag size={20} />
          {count > 0 && <b>{count}</b>}
        </Link>
        <Link className="btn" to="/reserve">
          <CalendarDays size={16} />
          Reserve a table
        </Link>
        <button
          className="burger"
          aria-label="Toggle navigation"
          aria-expanded={open}
          aria-controls="navigation"
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Bars />}
        </button>
      </header>
      <main key={pathname}>
        <Suspense fallback={<section>Loading…</section>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/menu/:id" element={<DishPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/account" element={<Account />} />
            <Route path="/menu" element={<Menu />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/reserve" element={<Reserve />} />
            <Route path="/manage/:id" element={<Manage />} />
            <Route path="/admin" element={<Admin />} />
            <Route
              path="*"
              element={<NotFound />}
            />
          </Routes>
        </Suspense>
      </main>
      <footer>
        <div>
          <h3>
            <img src="/logo.svg" alt="" />
            Saffron Courtyard
          </h3>
          <span>C-Scheme · Jaipur, Rajasthan</span>
        </div>
        <div>
          <small>Service hours · IST</small>
          <span>{describeHours(hours)}</span>
        </div>
        <div>
          <a href={maps} target="_blank" rel="noreferrer">
            Directions <ArrowUpRight size={15} />
          </a>
          <Link to="/contact">Contact us</Link>
          <Link to="/admin">Staff & demo</Link>
        </div>
        <div>
          Portfolio demo · Fictional restaurant · No real bookings or orders
        </div>
      </footer>
      <Toaster richColors />
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <BrowserRouter>
      <CartProvider>
        <Layout />
      </CartProvider>
    </BrowserRouter>
  </QueryClientProvider>,
);
