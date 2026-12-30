import { useSiteSettings } from "./site-settings";
import { Star } from "lucide-react";
import { apiRequest } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { readGuestCart, type CartDto } from "@/features/commerce/api";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Heart, Menu, Search, ShoppingBag, UserRound } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Dialog, DialogClose, DialogPanel, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState, LoadingState } from "@/components/shared/feedback";
import { mainNavigation } from "./navigation";

export function Wordmark() {
  return <Link className="wordmark" to="/"><span>THE MEMENTO</span></Link>;
}

const utilityLinks = [
  { label: "Account", to: "/account", Icon: UserRound },
  { label: "Wishlist", to: "/account/wishlist", Icon: Heart },
  { label: "Cart", to: "/cart", Icon: ShoppingBag },
] as const;

type SearchResult = { title: string; href: string; group: string };

function StoreSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const term = query.trim();

  useEffect(() => {
    if (!term) {
      setResults([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const [prodRes, svcRes] = await Promise.all([
          fetch(`/api/v1/products?q=${encodeURIComponent(term)}&limit=6`, { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
          fetch("/api/v1/services?limit=20", { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
        ]);
        if (controller.signal.aborted) return;
        const lower = term.toLowerCase();
        const products: SearchResult[] = ((prodRes?.items ?? []) as Array<{ slug: string; name: string }>).map((p) => ({
          title: p.name,
          href: `/shop/products/${p.slug}`,
          group: "Shop",
        }));
        const services: SearchResult[] = ((svcRes?.items ?? []) as Array<{ slug: string; title: string; summary?: string }>)
          .filter((s) => `${s.title} ${s.summary ?? ""}`.toLowerCase().includes(lower))
          .slice(0, 4)
          .map((s) => ({
            title: s.title,
            href: `/photography/${s.slug}`,
            group: "Photography",
          }));
        setResults([...services, ...products]);
      } catch {
        if (!controller.signal.aborted) setResults([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  return (
    <form action="/shop" role="search" className="store-search"
      onFocus={() => setOpen(true)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={event => { if (event.key === "Escape") { inputRef.current?.focus(); setOpen(false); } }}>
      <button type="button" onClick={()=>inputRef.current?.focus()} aria-label="Search"><Search size={19}/></button>
      <input ref={inputRef} name="q" type="search" aria-label="Search products" placeholder="Search products & services"
        autoComplete="off" maxLength={100} value={query} onChange={event => { setOpen(true); setQuery(event.target.value); }} />
      {open && term && (
        <div className="search-results" aria-live="polite">
          {searching ? <LoadingState label="Searching…" /> : results.length ? (
            <ul>{results.map(item => (
              <li key={item.href}>
                <Link to={item.href} onClick={() => { setOpen(false); setQuery(""); }}>
                  <span>{item.title}</span><ArrowRight size={16}/>
                </Link>
              </li>
            ))}</ul>
          ) : <EmptyState title="No matches" description="Try frames, albums or weddings." />}
        </div>
      )}
    </form>
  );
}

const shopLinks = [
  ["All Products","/shop"], ["Photo Frames","/shop/category/photo-frames"],
  ["Photo Albums","/shop/category/photo-albums"], ["Photo Prints","/shop/category/wall-art"],
  ["Canvas Prints","/shop/category/canvas-prints"], ["Personalised Gifts","/shop/category/personalised-gifts"],
  ["Wedding Collection","/#photo-albums"], ["Bulk Orders","/#bulk"], ["Offers","/offers"],
] as const;

function CartCount() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    let revision = 0;
    async function update() {
      const id = ++revision;
      try {
        const items = user ? (await apiRequest<CartDto>("/cart")).items : readGuestCart();
        if (active && revision === id) setCount(items.reduce((sum, item) => sum + item.quantity, 0));
      } catch { if (active) setCount(0); }
    }
    void update();
    window.addEventListener("cart-change", update);
    window.addEventListener("storage", update);
    return () => {
      active = false;
      window.removeEventListener("cart-change", update);
      window.removeEventListener("storage", update);
    };
  }, [user, pathname]);
  return <small aria-live="polite">{count}</small>;
}

function MobileMenu() {
  return (
    <Dialog>
      <DialogTrigger className="icon-link mobile-menu-trigger" aria-label="Open menu"><Menu size={23} /></DialogTrigger>
      <DialogPanel drawer title="Explore THE MEMENTO">
        <nav aria-label="Mobile navigation">
          <ul className="drawer-links">
            {mainNavigation.map((item) => (
              <li key={item.to}><DialogClose asChild><NavLink to={item.to} end={item.to === "/"}>{item.to === "/shop" ? "All products" : item.label}<ArrowRight size={17} /></NavLink></DialogClose></li>
            ))}
          </ul>
          <ul className="drawer-utilities">
            {shopLinks.slice(1,-1).map(([label,to]) => <li key={to}><DialogClose asChild><Link to={to}>{label}</Link></DialogClose></li>)}
            <li><DialogClose asChild><Link to="/gallery">Gallery</Link></DialogClose></li>
            <li><DialogClose asChild><Link to="/account/orders">Track orders</Link></DialogClose></li>
            <li><DialogClose asChild><Link to="/contact">Support</Link></DialogClose></li>
            {utilityLinks.map(({ label, to, Icon }) => (
              <li key={to}><DialogClose asChild><Link to={to}><Icon size={17} />{label}</Link></DialogClose></li>
            ))}
          </ul>
        </nav>
      </DialogPanel>
    </Dialog>
  );
}

export function Header() {
  const { pathname } = useLocation();
  const announcement = useSiteSettings()?.announcement;
  return (
    <header className="site-header store-header">
      <div className="site-announcement">
        {announcement || <><Link to="/studio"><Star size={12} fill="currentColor"/> AI Product Studio</Link>
          <Link to="/account/orders">Track order</Link><Link to="/contact">Help</Link></>}
      </div>
      <div className="shell header-inner">
        <MobileMenu />
        <Wordmark />
        <nav aria-label="Shop by category" className="shopping-nav">
          <Link to="/shop?collection=newArrival">New arrivals</Link>
          <Link to="/shop/category/photo-frames">Frames</Link>
          <Link to="/shop/category/photo-albums">Albums</Link>
          <Link to="/shop/category/personalised-gifts">Gifts</Link>
          <Link to="/#bulk">Bulk orders</Link>
        </nav>
        <div className="header-actions">
          <div className="mode-switch">
            <Link className={pathname.startsWith("/photography") ? "" : "selected"} to="/shop">Shop</Link>
            <Link className={pathname.startsWith("/photography") ? "selected" : ""} to="/photography">Photography</Link>
          </div>
          <StoreSearch />
          {utilityLinks.map(({ label, to, Icon }) => (
            <Link key={to} to={to} className={"icon-link header-" + label.toLowerCase()} title={label}>
              <Icon size={20}/><span className="sr-only">{label}</span>{label === "Cart" && <CartCount/>}
            </Link>
          ))}
        </div>

      </div>
    </header>
  );
}
