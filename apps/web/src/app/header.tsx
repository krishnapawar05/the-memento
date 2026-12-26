import { Headphones, Truck } from "lucide-react";
import { apiRequest } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { readGuestCart, type CartDto } from "@/features/commerce/api";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Heart, Menu, Search, ShoppingBag, UserRound } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Dialog, DialogClose, DialogPanel, DialogTrigger } from "@/components/ui/dialog";
import { Dropdown, DropdownItem, DropdownPanel, DropdownTrigger } from "@/components/ui/dropdown";
import { FormField, Input } from "@/components/ui/forms";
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

function SearchDialog() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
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
    <Dialog onOpenChange={(open) => { if (!open) { setQuery(""); setResults([]); } }}>
      <DialogTrigger className="icon-link" aria-label="Search"><Search size={20}/></DialogTrigger>
      <DialogPanel title="Search" initialFocus={inputRef} description="Search live photography services and personalised keepsakes.">
        <FormField id="site-search" label="Search services and keepsakes">
          <Input ref={inputRef} id="site-search" type="search" value={query} placeholder="Try photo albums, wedding or canvas" onChange={(event) => setQuery(event.target.value)} />
        </FormField>
        {term && (
          <div className="search-results" aria-live="polite">
            {searching ? (
              <LoadingState label="Searching…" />
            ) : results.length ? (
              <ul>{results.map((item) => (
                <li key={item.href}>
                  <DialogClose asChild>
                    <Link to={item.href}>
                      <span>{item.title}</span>
                      <ArrowRight size={16} />
                    </Link>
                  </DialogClose>
                </li>
              ))}</ul>
            ) : <EmptyState title="No matches" description="Try weddings, portraits, frames, albums or mugs." />}
          </div>
        )}
      </DialogPanel>
    </Dialog>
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
  const storefront = useLocation().pathname === "/";
  const [announcement, setAnnouncement] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/site-settings", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { announcement?: string | null } | null) => {
        if (!controller.signal.aborted && data?.announcement) setAnnouncement(data.announcement);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <header className={storefront ? "site-header store-header" : "site-header"}>
      {announcement && (
        <div className="site-announcement" role="status">
          <div className="shell">{announcement}</div>
        </div>
      )}
      <div className="shell header-inner">
        <MobileMenu />
        <Wordmark />
        {storefront && <form action="/shop" role="search" className="store-search">
          <input name="q" type="search" aria-label="Search products" placeholder="Search frames, albums & gifts" maxLength={100}/>
          <button aria-label="Search"><Search size={19}/></button>
        </form>}
        {storefront ? <nav aria-label="Shop by category" className="shopping-nav">
          {shopLinks.map(([label,to]) => <Link to={to} key={to}>{label}</Link>)}
        </nav> : <nav className="desktop-nav" aria-label="Main navigation">
          <ul className="flex items-center">
            {mainNavigation.map((item) => (
              <li key={item.to} className="nav-entry">
                <NavLink to={item.to} end={item.to === "/"} className="nav-link">{item.to === "/shop" ? "All products" : item.label}</NavLink>
                {"children" in item && (
                  <Dropdown>
                    <DropdownTrigger className="nav-trigger" aria-label={item.label + " links"}><ChevronDown size={13} /></DropdownTrigger>
                    <DropdownPanel align="start">
                      {item.children.map((child) => <DropdownItem key={child.to} asChild><Link to={child.to}>{child.label}</Link></DropdownItem>)}
                    </DropdownPanel>
                  </Dropdown>
                )}
              </li>
            ))}
          </ul>
        </nav>}
        <div className="header-actions">
          {storefront && <>
            <Link to="/account/orders" className="icon-link service-action"><Truck size={20}/>Track orders</Link>
            <Link to="/contact" className="icon-link service-action"><Headphones size={20}/>Support</Link>
          </>}
          {!storefront && <SearchDialog />}
          {utilityLinks.map(({ label, to, Icon }) => (
            <Link key={to} to={to} className={"icon-link header-" + label.toLowerCase()} aria-label={storefront && label==="Cart" ? undefined : label}><Icon size={20} />{storefront && <span>{label}</span>}{storefront && label === "Cart" && <CartCount/>}</Link>
          ))}
        </div>
      </div>
    </header>
  );
}
