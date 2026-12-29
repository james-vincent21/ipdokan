"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { WalletBalance } from "./wallet-balance";
import { clearAdminDashboardCache } from "@/lib/admin-dashboard-cache";
import { useCurrencyPreference } from "@/lib/currency-preference";
import { Icon } from "@/components/ui/icons";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { productHref } from "@/lib/proxy-links";
import { NotificationBell } from "@/components/layout/notification-bell";
import { AuthCard } from "@/components/sections/auth-card";
import { cartCount, onCartChange, readCart } from "@/lib/cart-store";
import { useErrorToast } from "@/lib/toast";
import { OPEN_SEARCH } from "@/lib/search-event";
import "@/styles/site-nav.css";
import BrandLogo from "@/components/ui/brand-logo";

// The signed-in user's photo (from their Google account), or their first letter when there is none
// or it fails to load. Google photos are loaded without a referrer, which Google requires.
function UserAvatar({ user }) {
  const [broken, setBroken] = useState(false);
  const letter = (user.name || user.email || "U").slice(0, 1).toUpperCase();
  if (user.image && !broken) return <img className="signed-in-avatar signed-in-photo" src={user.image} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
  return <span className="signed-in-avatar">{letter}</span>;
}

// Closes a pop-up menu on a click outside it or on Escape.
function useDismiss(ref, open, close) {
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => { if (!ref.current?.contains(event.target)) close(); };
    const onKey = (event) => { if (event.key === "Escape") close(); };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); window.removeEventListener("keydown", onKey); };
  }, [ref, open, close]);
}

// Small round flags for the currency picker (SVG, so they look the same on every system).
function Flag({ code }) {
  if (code === "BDT") return <svg className="sn-flag" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#006a4e" /><circle cx="8.6" cy="10" r="4.4" fill="#f42a41" /></svg>;
  return <svg className="sn-flag" viewBox="0 0 20 20" aria-hidden="true"><defs><clipPath id="sn-flag-us"><circle cx="10" cy="10" r="10" /></clipPath></defs><g clipPath="url(#sn-flag-us)"><rect width="20" height="20" fill="#fff" />{[0, 2, 4, 6, 8, 10, 12].map((row) => <rect key={row} y={row * 1.54} width="20" height="1.54" fill="#d22f3c" />)}<rect width="10" height="10.8" fill="#3c3b6e" /><g fill="#fff">{[[2.2, 2.2], [5, 2.2], [7.8, 2.2], [3.6, 4.6], [6.4, 4.6], [2.2, 7], [5, 7], [7.8, 7]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r=".55" />)}</g></g></svg>;
}

const CURRENCIES = [{ code: "USD", label: "US Dollar" }, { code: "BDT", label: "Bangladeshi Taka" }];

// "USD ▾" pill in the bar; opens a short list of display currencies.
function CurrencyMenu({ currency, onChange }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(boxRef, open, close);
  return <div className={`sn-pop${open ? " is-open" : ""}`} ref={boxRef}>
    <button type="button" className="sn-currency" aria-haspopup="true" aria-expanded={open} aria-label={`Display currency: ${currency}`} onClick={() => setOpen(!open)}>
      <Flag code={currency} /><span>{currency}</span><Icon name="chevronDown" className="sn-caret" />
    </button>
    {open && <div className="sn-pop-menu sn-currency-menu">
      {CURRENCIES.map((item) => <button type="button" key={item.code} className={item.code === currency ? "is-selected" : ""} aria-pressed={item.code === currency} onClick={() => { onChange(item.code); setOpen(false); }}>
        <Flag code={item.code} /><span><strong>{item.code}</strong><small>{item.label}</small></span>
      </button>)}
    </div>}
  </div>;
}

// Phone menu version: both currencies side by side.
function CurrencySwitch({ currency, onChange }) {
  return <div className="sn-currency-switch" role="group" aria-label="Display currency">
    {CURRENCIES.map((item) => <button type="button" key={item.code} className={item.code === currency ? "is-selected" : ""} aria-pressed={item.code === currency} onClick={() => onChange(item.code)}><Flag code={item.code} />{item.code}</button>)}
  </div>;
}

// Avatar with an online dot; opens the account menu (profile, wallet, admin, sign out).
function AccountMenu({ user, isAdmin, currency, onSignOut }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(boxRef, open, close);
  return <div className={`sn-pop sn-account${open ? " is-open" : ""}`} ref={boxRef}>
    <button type="button" className="sn-account-button" aria-haspopup="true" aria-expanded={open} aria-label="Account menu" title={user.name || user.email || "Account"} onClick={() => setOpen(!open)}>
      <span className="sn-avatar"><UserAvatar user={user} /><i className="sn-online" aria-hidden="true" /></span>
      <Icon name="chevronDown" className="sn-caret" />
    </button>
    {open && <div className="sn-pop-menu sn-account-menu">
      <div className="sn-account-head"><UserAvatar user={user} /><span><strong>{user.name || "Your account"}</strong><small>{user.email}</small></span></div>
      <a href="/profile" onClick={close}><Icon name="user" />My account</a>
      <a href="/wallet" onClick={close}><Icon name="wallet" />Wallet<WalletBalance signedIn currency={currency} /></a>
      <a href="/checkout" onClick={close}><Icon name="cart" />Cart</a>
      {isAdmin && <a href="/admin" onClick={close}><Icon name="dashboard" />Admin dashboard</a>}
      <button type="button" className="sn-account-signout" onClick={() => { close(); onSignOut(); }}><Icon name="logout" />Sign out</button>
    </div>}
  </div>;
}

// Number of items in the cart, kept live (this tab, other tabs and, when signed in, other devices).
const useCartCount = () => useSyncExternalStore(onCartChange, () => cartCount(readCart()), () => 0);

// Product categories shown under "Services" in the nav (and searchable on their own).
// Discount Proxy Panel sits directly in the nav so every visitor sees it.
const serviceItems = [
  { label: "Monthly ISP Proxy", href: "/isp-proxy", icon: "wifi", note: "ISP & Premium ISP · choose location" },
  { label: "Private Proxy", href: "/private-proxy", icon: "shield", note: "Dedicated datacenter IPs" },
  { label: "Residential Static Proxy", href: "/static-residential-proxy", icon: "home", note: "Real home IPs that stay fixed" },
  { label: "Dedicated Servers", href: "/dedicated-servers", icon: "server", note: "Bare-metal servers" },
  { label: "VPS", href: "/vps", icon: "cloud", note: "Virtual private servers" },
];
const allItem = { label: "All Item", href: "/catalog", icon: "grid" };
const discountItem = { label: "Discount Proxy Panel", href: "/discount-proxy-panel", icon: "discount" };
const supportItem = { label: "Support", href: "/contact", icon: "support" };
const blogItem = { label: "Blog", href: "/blog", icon: "blog" };
const navItems = [allItem, discountItem, ...serviceItems, blogItem, supportItem];
const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

// Which nav item belongs to the current page ("" = none, e.g. the home page or the profile).
function navKeyFor({ pathname, search, hash }) {
  const category = new URLSearchParams(search).get("category") || "";
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/wallet")) return "wallet";
  if (pathname.startsWith("/checkout")) return "cart";
  if (pathname.startsWith("/proxies") || ["/isp-proxy", "/private-proxy", "/static-residential-proxy", "/vps", "/dedicated-servers"].includes(pathname)) return "services";
  if (pathname === "/discount-proxy-panel") return "discount";
  if (pathname === "/contact") return "support";
  if (pathname.startsWith("/catalog")) return category === discountItem.label ? "discount" : ["Dedicated Servers", "VPS"].includes(category) ? "services" : "all";
  if (pathname.startsWith("/product")) return "all";
  if (pathname.startsWith("/blog")) return "blog";
  if (pathname === "/" && hash === "#support") return "support";
  return "";
}
// The item that was current when a nav link was clicked; the next page slides the pill from there.
const NAV_FROM_KEY = "ipdokan-nav-from";
// Read once per page load (the placement effect runs again when the session loads, and twice in dev).
let navSlideFrom = null;

export function SiteHeader() {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const servicesRef = useRef(null);
  const closeServices = useCallback(() => setServicesOpen(false), []);
  useDismiss(servicesRef, servicesOpen, closeServices);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchProducts, setSearchProducts] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  useErrorToast(searchError);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  useErrorToast(authMessage);
  // Which signed-in email the admin check answered for; a different (or no) user counts as not admin.
  const [adminCheck, setAdminCheck] = useState({ email: "", ok: false });
  const userEmail = sessionPending ? "" : session?.user?.email || "";
  const isAdmin = Boolean(userEmail) && adminCheck.email === userEmail && adminCheck.ok;
  const [currency, setCurrency] = useCurrencyPreference();
  const itemsInCart = useCartCount();
  const headerRef = useRef(null);

  // Marks the header once the page is scrolled (transparent at the top, a see-through tint after),
  // and draws the scroll progress around the bar's border: clockwise from the top-left, full at the bottom.
  const progressRef = useRef(null);
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      header.classList.toggle("is-scrolled", window.scrollY > 4);
      const ring = progressRef.current;
      if (!ring) return;
      const room = document.documentElement.scrollHeight - window.innerHeight;
      const progress = room > 0 ? Math.min(1, Math.max(0, window.scrollY / room)) : 0;
      ring.style.strokeDashoffset = String(100 - progress * 100);
      ring.style.opacity = progress > 0.002 ? "1" : "0";
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  const searchInputRef = useRef(null);
  const navRef = useRef(null);
  const indicatorRef = useRef(null);
  const currentNavKey = useRef("");
  const searchLoadedRef = useRef(false);
  const matchingNavItems = searchQuery.trim()
    ? navItems.filter((item) => item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : [];
  const matchingProducts = searchQuery.trim()
    ? searchProducts.filter((product) => [product.name, product.brand, product.category, product.codeNumber].some((field) => String(field || "").toLowerCase().includes(searchQuery.trim().toLowerCase()))).slice(0, 8)
    : [];

  // Marks the current nav item and moves the blue pill behind it. After a click on another page the pill
  // starts at the item that was current there and slides over. Done on the DOM, before paint.
  useLayoutEffect(() => {
    const nav = navRef.current;
    const indicator = indicatorRef.current;
    if (!nav || !indicator) return undefined;
    const itemFor = (key) => (key ? nav.querySelector(`[data-nav-key="${key}"]`) : null);
    const place = (element, animate) => {
      if (!element || !element.offsetParent) { indicator.style.opacity = "0"; return; }
      const box = nav.getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      indicator.style.transition = animate ? "" : "none";
      indicator.style.transform = `translate(${rect.left - box.left}px, ${rect.top - box.top + 1}px)`;
      indicator.style.width = `${rect.width}px`;
      indicator.style.height = `${rect.height}px`;
      indicator.style.opacity = "1";
    };
    // Moves the pill to the current item: a slide from the previous item when it changed, otherwise a
    // smooth correction (so a re-run during a slide continues it instead of jumping to the end).
    const sync = () => {
      const key = navKeyFor(window.location);
      const previous = currentNavKey.current;
      currentNavKey.current = key;
      nav.querySelectorAll("[data-nav-key]").forEach((element) => {
        const current = element.dataset.navKey === key;
        element.classList.toggle("is-current", current);
        if (element.tagName === "A") { if (current) element.setAttribute("aria-current", "page"); else element.removeAttribute("aria-current"); }
      });
      if (previous && previous !== key && itemFor(previous)) {
        place(itemFor(previous), false);
        indicator.getBoundingClientRect(); // apply the start position before the slide
        place(itemFor(key), true);
      } else place(itemFor(key), Boolean(previous) && indicator.style.opacity === "1");
    };
    if (navSlideFrom === null) {
      navSlideFrom = "";
      try { navSlideFrom = sessionStorage.getItem(NAV_FROM_KEY) || ""; sessionStorage.removeItem(NAV_FROM_KEY); } catch { /* storage blocked */ }
    }
    if (!currentNavKey.current) { currentNavKey.current = navSlideFrom; navSlideFrom = ""; }
    sync();
    const relayout = () => place(itemFor(currentNavKey.current), true);
    const onHash = () => sync();
    const observer = new ResizeObserver(relayout);
    observer.observe(nav);
    nav.querySelectorAll("[data-nav-key]").forEach((element) => observer.observe(element));
    window.addEventListener("hashchange", onHash);
    document.fonts?.ready.then(relayout).catch(() => {});
    return () => { observer.disconnect(); window.removeEventListener("hashchange", onHash); };
  }, [isAdmin, session?.user, sessionPending]);

  // Remembers which item was current when a nav link is clicked, for the slide on the next page.
  function rememberNavStart(event) {
    if (!event.target.closest?.("a[data-nav-key]")) return;
    try { sessionStorage.setItem(NAV_FROM_KEY, currentNavKey.current); } catch { /* storage blocked */ }
  }

  useEffect(() => {
    if (!userEmail) return undefined;
    let active = true;
    fetch(`${apiUrl}/api/admin/access`, { credentials: "include" })
      .then((response) => { if (active) setAdminCheck({ email: userEmail, ok: response.ok }); })
      .catch(() => { if (active) setAdminCheck({ email: userEmail, ok: false }); });
    return () => { active = false; };
  }, [userEmail]);

  useEffect(() => {
    if (!searchOpen) return undefined;
    searchInputRef.current?.focus();
    if (!searchLoadedRef.current) {
      setSearchLoading(true);
      setSearchError("");
      fetch(`${apiUrl}/api/products`, { cache: "no-store" })
        .then(async (response) => {
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Could not load products.");
          setSearchProducts(result.products || []);
          searchLoadedRef.current = true;
        })
        .catch(() => setSearchError("Products could not be loaded. Try again in a moment."))
        .finally(() => setSearchLoading(false));
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setSearchOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [searchOpen]);

  // Search bars elsewhere on the page (the home page hero on phones) open the same window.
  useEffect(() => {
    const open = () => { setSearchQuery(""); setSearchOpen(true); setMenuOpen(false); };
    window.addEventListener(OPEN_SEARCH, open);
    return () => window.removeEventListener(OPEN_SEARCH, open);
  }, []);

  // The phone/tablet menu closes on Escape, on a click outside the header and when the window grows
  // back to the desktop layout.
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  useDismiss(headerRef, menuOpen, closeMenu);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const wide = window.matchMedia("(min-width: 1181px)");
    const onChange = () => { if (wide.matches) setMenuOpen(false); };
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, [menuOpen]);

  useEffect(() => {
    if (!authOpen) return undefined;
    function closeOnEscape(event) {
      if (event.key === "Escape") setAuthOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [authOpen]);

  function submitSearch(event) {
    event.preventDefault();
    if (matchingProducts[0]) {
      window.location.href = productHref(matchingProducts[0]);
      setSearchQuery("");
      setMenuOpen(false);
      setSearchOpen(false);
    } else if (matchingNavItems[0]) {
      window.location.href = matchingNavItems[0].href;
      setSearchQuery("");
      setMenuOpen(false);
      setSearchOpen(false);
    }
  }

  async function signOut() {
    setAuthMessage("");
    try {
      const result = await authClient.signOut();
      if (result?.error) throw new Error(result.error.message || "Could not sign out.");
      clearAdminDashboardCache();
      window.dispatchEvent(new Event("ipdokan:signout"));
      window.location.assign("/");
    } catch (error) { setAuthMessage(error.message || "Could not sign out."); }
  }

  const signedIn = Boolean(session?.user);
  const cartBadge = itemsInCart > 0 ? <span className="sn-count" aria-label={`${itemsInCart} in cart`}>{itemsInCart > 99 ? "99+" : itemsInCart}</span> : null;
  const openSearch = () => { setSearchQuery(""); setSearchOpen(true); setMenuOpen(false); };
  const openSignIn = () => { setMenuOpen(false); setAuthMessage(""); setAuthOpen(true); };

  return (
    <>
    <header className={`site-header sn${signedIn ? " is-signed-in" : ""}`} id="top" ref={headerRef}>
      <div className="sn-bar">
        <svg className="sn-progress" aria-hidden="true" focusable="false"><rect ref={progressRef} pathLength="100" /></svg>
        <Link className="sn-brand" href="/" aria-label="IP DOKAN home">
          <BrandLogo className="sn-logo" />
        </Link>
        <span className="sn-divider sn-divider-brand" aria-hidden="true" />
        <nav id="primary-navigation" ref={navRef} onClickCapture={rememberNavStart} className={`sn-nav${menuOpen ? " is-open" : ""}`} aria-label="Main navigation">
          <span className="sn-indicator" ref={indicatorRef} aria-hidden="true" />
          <a className="sn-link" data-nav-key="all" href={allItem.href} onClick={() => setMenuOpen(false)}><Icon name={allItem.icon} className="sn-link-icon" />{allItem.label}</a>
          <a className="sn-link" data-nav-key="discount" href={discountItem.href} onClick={() => setMenuOpen(false)}><Icon name={discountItem.icon} className="sn-link-icon" />{discountItem.label}</a>
          <div
            className={`sn-dropdown${servicesOpen ? " is-open" : ""}`}
            ref={servicesRef}
            onKeyDown={(event) => { if (event.key === "Escape") setServicesOpen(false); }}
          >
            <button className="sn-link sn-link-services" data-nav-key="services" type="button" aria-expanded={servicesOpen} aria-controls="services-menu" onClick={() => setServicesOpen((open) => !open)}>
              <Icon name="layers" className="sn-link-icon" />Services<Icon name="chevronDown" className="sn-caret" />
            </button>
            <div className="sn-dropdown-menu" id="services-menu">
              {serviceItems.map((item) => (
                <a className="sn-dropdown-item" href={item.href} key={item.label} onClick={() => { setServicesOpen(false); setMenuOpen(false); }}>
                  <span className="sn-dropdown-icon"><Icon name={item.icon} /></span>
                  <span><strong>{item.label}</strong><small>{item.note}</small></span>
                </a>
              ))}
            </div>
          </div>
          <a className="sn-link" data-nav-key="blog" href={blogItem.href} onClick={() => setMenuOpen(false)}><Icon name={blogItem.icon} className="sn-link-icon" />{blogItem.label}</a>
          <a className="sn-link" data-nav-key="support" href={supportItem.href} onClick={() => setMenuOpen(false)}><Icon name={supportItem.icon} className="sn-link-icon" />{supportItem.label}</a>
          {isAdmin && <a className="sn-link" data-nav-key="admin" href="/admin" onClick={() => setMenuOpen(false)}><Icon name="shield" className="sn-link-icon" />Admin</a>}
          {/* Phones: the tools that no longer fit in the bar. */}
          {signedIn && <button className="sn-link sn-search-link" type="button" onClick={openSearch}><Icon name="search" className="sn-link-icon" />Search</button>}
          <div className="sn-nav-extra">
            <CurrencySwitch currency={currency} onChange={setCurrency} />
            <ThemeToggle />
          </div>
        </nav>
        <button className="sn-search" type="button" aria-label="Search products and services" onClick={openSearch}>
          <Icon name="search" className="sn-search-icon" /><span className="sn-search-text">Search...</span>
        </button>
        <span className="sn-divider sn-divider-tools" aria-hidden="true" />
        <div className="sn-tools">
          <span className="sn-hide-phone"><ThemeToggle /></span>
          <span className="sn-hide-phone"><CurrencyMenu currency={currency} onChange={setCurrency} /></span>
          {signedIn && <a className="sn-wallet" href="/wallet" title="Wallet" aria-label="Wallet" onClick={() => setMenuOpen(false)}><Icon name="wallet" /><WalletBalance signedIn currency={currency} /></a>}
          <a className="sn-round sn-cart" href="/checkout" title="Cart" aria-label="Cart" onClick={() => setMenuOpen(false)}><Icon name="cart" />{cartBadge}</a>
          <NotificationBell signedIn={signedIn} />
          {signedIn
            ? <AccountMenu user={session.user} isAdmin={isAdmin} currency={currency} onSignOut={signOut} />
            : sessionPending ? <span className="sn-session-loading" aria-label="Checking sign-in status" />
            : <button className="sn-signin" type="button" onClick={openSignIn}><Icon name="user" /><span>Sign in</span></button>}
          <button className="sn-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="primary-navigation" aria-label={menuOpen ? "Close menu" : "Open menu"} onClick={() => setMenuOpen(!menuOpen)}>
            <span className="sn-menu-lines" aria-hidden="true"><i /><i /><i /></span>
          </button>
        </div>
      </div>
    </header>
    {searchOpen && (
      <div className="search-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSearchOpen(false); }}>
        <section className="search-modal" role="dialog" aria-modal="true" aria-labelledby="search-modal-title">
          <div className="search-modal-heading">
          <div><span className="search-modal-kicker">IP DOKAN</span><h2 id="search-modal-title">Search products &amp; services</h2></div>
            <button className="search-modal-close" type="button" aria-label="Close search" onClick={() => setSearchOpen(false)}>×</button>
          </div>
          <form className="search-modal-form" role="search" onSubmit={submitSearch}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.8" /><path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            <input ref={searchInputRef} type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Try ‘9proxy’, ‘5 GB’, or ‘VPS’" aria-label="Search products and services" />
            <kbd>ESC</kbd>
          </form>
          {searchQuery.trim() ? (
            <div className="search-modal-results">
              {matchingProducts.map((product) => (
                <a href={productHref(product)} key={`product-${product.id}`} onClick={() => { setSearchQuery(""); setMenuOpen(false); setSearchOpen(false); }}>
                  <span className="search-result-icon" aria-hidden="true">{product.name?.trim()?.charAt(0).toUpperCase() || "P"}</span><span>{product.name}<small>{product.brand || product.category || product.codeNumber}</small></span><span className="search-result-arrow"><Icon name="arrowUpRight" /></span>
                </a>
              ))}
              {matchingNavItems.map((item) => (
                <a href={item.href} key={`nav-${item.label}`} onClick={() => { setSearchQuery(""); setMenuOpen(false); setSearchOpen(false); }}>
                  <span className="search-result-icon"><Icon name={item.icon} /></span><span>{item.label}<small>Category</small></span><span className="search-result-arrow"><Icon name="arrowUpRight" /></span>
                </a>
              ))}
              {!matchingProducts.length && !matchingNavItems.length && <p className="search-empty">{searchLoading ? "Searching products…" : searchError || "No matching products or services found."}</p>}
            </div>
          ) : <p className="search-hint">Search product name, brand, category, or service.</p>}
        </section>
      </div>
    )}
    {authOpen && (
      <div className="auth-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAuthOpen(false); }}>
        <AuthCard onClose={() => setAuthOpen(false)} />
      </div>
    )}
    </>
  );
}
