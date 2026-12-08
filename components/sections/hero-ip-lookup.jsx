"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCurrencyPreference } from "@/lib/currency-preference";
import { productHref } from "@/lib/proxy-links";

// The hero's search box. One box, two kinds of search:
// - an IP address (digits and dots, or IPv6): looked up through the API's /api/ip-lookup
//   (location, ISP, ASN, timezone). On load it shows the visitor's own IP.
// - anything else ("9proxy", "5 GB", "VPS"): IP DOKAN products from /api/products, matched by name,
//   brand, category and code, linking to the product page.
// Both search by themselves once the visitor pauses typing (Enter searches at once).
const IP_DEBOUNCE_MS = 600;
const PRODUCT_DEBOUNCE_MS = 300;
const MAX_PRODUCTS = 6;
const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

const show = (value) => (value === undefined || value === null || value === "" ? "—" : String(value));

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
// Only complete addresses are searched while typing, so "8.8." does not show an error.
function isCompleteIp(value) {
  if (IPV4.test(value)) return true;
  if (!value.includes(":") || !/^[0-9a-f:.]+$/i.test(value)) return false;
  try { new URL(`http://[${value}]/`); return true; } catch { return false; }
}
// Is the visitor typing an IP address (even an unfinished one)? Otherwise it is a product search.
const isIpInput = (value) => /^[\d.]+$/.test(value) || (value.includes(":") && /^[0-9a-f:.]+$/i.test(value));

function formatPrice(amount, currency) {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency, minimumFractionDigits: currency === "BDT" && Number.isInteger(Number(amount)) ? 0 : 2 }).format(amount); }
  catch { return `${currency} ${Number(amount).toFixed(2)}`; }
}
function lowestPrice(product, currency) {
  const prices = (product.variants?.length ? product.variants : [product])
    .map((item) => Number(currency === "BDT" ? item.priceBdt : (item.priceUsd ?? item.price)))
    .filter((value) => value > 0);
  return prices.length ? Math.min(...prices) : 0;
}
function matchProducts(products, text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored = products.map((product) => {
    const name = String(product.name || "").toLowerCase();
    const haystack = [product.name, product.brand, product.category, product.codeNumber, ...(product.variants || []).map((variant) => variant.name)].join(" ").toLowerCase();
    if (!words.every((word) => haystack.includes(word))) return null;
    // Name matches first, then the rest; in stock before out of stock.
    const score = (name.startsWith(words[0]) ? 3 : 0) + (words.every((word) => name.includes(word)) ? 2 : 0) + (product.available > 0 ? 1 : 0);
    return { product, score };
  }).filter(Boolean);
  return scored.sort((a, b) => b.score - a.score).map((item) => item.product);
}

// An empty ip looks up the visitor's own address.
async function fetchLookup(ip, signal) {
  const params = ip ? `?ip=${encodeURIComponent(ip)}` : "";
  const response = await fetch(`${apiUrl}/api/ip-lookup${params}`, { cache: "no-store", signal });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Could not look up this IP address.");
  return body;
}

export function HeroIpLookup() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [products, setProducts] = useState(null); // loaded the first time someone searches for a product
  const [productsError, setProductsError] = useState("");
  const [productQuery, setProductQuery] = useState(""); // the debounced product search text
  const [currency] = useCurrencyPreference();
  const request = useRef(null);
  const mine = useRef(null); // the visitor's own IP, shown again when the box is cleared
  const lastSearched = useRef("");
  const productsLoading = useRef(false);

  const text = query.trim();
  const productMode = Boolean(text) && !isIpInput(text);

  const run = useCallback(async (ip) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    lastSearched.current = ip;
    setLoading(true);
    setError("");
    try {
      setResult(await fetchLookup(ip, controller.signal));
    } catch (caught) {
      if (caught.name === "AbortError") return;
      setResult(null);
      setError(caught.message || "Could not look up this IP address.");
    } finally {
      if (request.current === controller) setLoading(false);
    }
  }, []);

  const loadProducts = useCallback(() => {
    if (productsLoading.current) return;
    productsLoading.current = true;
    setProductsError("");
    fetch(`${apiUrl}/api/products`, { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || "Could not load products.");
        setProducts(body.products || []);
      })
      .catch(() => setProductsError("Products could not be loaded. Please try again."))
      .finally(() => { productsLoading.current = false; });
  }, []);

  // On load: the visitor's own IP. If it is private (local network), just wait for a search.
  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    fetchLookup("", controller.signal)
      .then((body) => { mine.current = body; setResult(body); })
      .catch(() => {})
      .finally(() => { if (request.current === controller) setLoading(false); });
    return () => controller.abort();
  }, []);

  // Debounced search while typing: IP lookups once the address is complete, products after a short pause.
  useEffect(() => {
    if (!text) return undefined;
    if (!isIpInput(text)) {
      const timer = setTimeout(() => {
        setProductQuery(text);
        if (!products) loadProducts();
      }, PRODUCT_DEBOUNCE_MS);
      return () => clearTimeout(timer);
    }
    if (!isCompleteIp(text) || text === lastSearched.current) return undefined;
    const timer = setTimeout(() => run(text), IP_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, products, loadProducts, run]);

  const matches = useMemo(() => (products && productQuery ? matchProducts(products, productQuery) : []), [products, productQuery]);

  function change(event) {
    const value = event.target.value;
    setQuery(value);
    const next = value.trim();
    if (next && !isIpInput(next)) return; // product search: handled by the debounce above
    // A complete IP will be searched after the pause: show "Searching…" right away.
    if (isCompleteIp(next) && next !== lastSearched.current) { setLoading(true); setError(""); } else if (next) setLoading(false);
    if (next) return;
    // Cleared: stop any search and show the visitor's own IP again.
    request.current?.abort();
    lastSearched.current = "";
    setProductQuery("");
    setLoading(false);
    setError("");
    setResult(mine.current);
  }

  function submit(event) {
    event.preventDefault();
    if (!text) { setError("Type an IP address (e.g. 8.8.8.8) or a product name."); return; }
    if (productMode) {
      // Enter on a product search opens the best match, or the catalog if nothing matched yet.
      const best = productQuery === text ? matches[0] : matchProducts(products || [], text)[0];
      if (best) window.location.href = productHref(best);
      else { setProductQuery(text); if (!products) loadProducts(); }
      return;
    }
    run(text);
  }

  async function copy() {
    if (!result?.ip) return;
    try {
      await navigator.clipboard.writeText(result.ip);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard blocked: nothing to do */ }
  }

  const place = result ? [result.city, result.region, result.country].filter(Boolean).join(", ") : "";
  const rows = result ? [
    ["Country", `${result.flag ? `${result.flag} ` : ""}${show(result.country)}`],
    ["Region", show(result.region)],
    ["City", show(result.city)],
    ["ISP", show(result.isp)],
    ["Organization", show(result.org)],
    ["ASN", result.asn ? `AS${result.asn}` : "—"],
    ["Timezone", show(result.timezone)],
    ["Coordinates", result.latitude != null && result.longitude != null ? `${Number(result.latitude).toFixed(4)}, ${Number(result.longitude).toFixed(4)}` : "—"],
  ] : [];
  const productsPending = productMode && (productQuery !== text || (!products && !productsError));

  return (
    <section className="hero-lookup" aria-labelledby="hero-lookup-title">
      <div className="hero-lookup-head">
        <span className="hero-lookup-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
        </span>
        <div>
          <h2 id="hero-lookup-title">IP Lookup &amp; Product Search</h2>
          <p>Type an IP address, or a product like 9proxy, 5 GB or VPS</p>
        </div>
      </div>

      <form className="hero-lookup-form" onSubmit={submit} role="search">
        <label className="sr-only" htmlFor="hero-lookup-input">IP address or product</label>
        <svg className="hero-lookup-search" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
        <input
          id="hero-lookup-input"
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck="false"
          placeholder="8.8.8.8 or a product name"
          value={query}
          maxLength={60}
          onChange={change}
        />
        <button className="button button-primary" type="submit" disabled={productMode ? productsPending : loading}>{(productMode ? productsPending : loading) ? "Searching…" : "Search"}</button>
      </form>
      {text && !productMode && !isCompleteIp(text) ? <p className="hero-lookup-hint">Keep typing — it searches by itself once the IP is complete.</p> : null}

      <div className="hero-lookup-body" aria-live="polite">
        {productMode ? <div className="hero-lookup-products">
          {productsError ? <p className="hero-lookup-error" role="alert">{productsError}</p> : null}
          {!productsError && productsPending && !matches.length ? <p className="hero-lookup-empty">Searching products…</p> : null}
          {!productsError && !productsPending && !matches.length ? <p className="hero-lookup-empty">No products match “{text}”. Try a brand, a category or a size like 5 GB.</p> : null}
          {matches.length ? <>
            <p className="hero-lookup-count">{matches.length} {matches.length === 1 ? "product" : "products"} found</p>
            <ul>
              {matches.slice(0, MAX_PRODUCTS).map((product) => {
                const price = lowestPrice(product, currency);
                return <li key={product.id}>
                  <a href={productHref(product)}>
                    <span className="hero-lookup-thumb">{product.imageUrl ? <img src={product.imageUrl} alt="" loading="lazy" /> : (product.name || "P").charAt(0).toUpperCase()}</span>
                    <span className="hero-lookup-product-text">
                      <strong>{product.name}</strong>
                      <small>{[product.brand || product.category, product.available > 0 ? "In stock" : "Out of stock"].filter(Boolean).join(" · ")}</small>
                    </span>
                    <span className="hero-lookup-price">{price ? <>From <b>{formatPrice(price, currency)}</b></> : "View"}</span>
                  </a>
                </li>;
              })}
            </ul>
            {matches.length > MAX_PRODUCTS ? <a className="hero-lookup-more" href={`/catalog?q=${encodeURIComponent(text)}`}>See all {matches.length} products →</a> : null}
          </> : null}
        </div> : <>
          {error ? <p className="hero-lookup-error" role="alert">{error}</p> : null}
          {!error && result ? <>
            <div className="hero-lookup-ip">
              <div>
                <span>{result.mine ? "Your IP address" : "IP address"}{result.type ? ` · ${result.type}` : ""}</span>
                <strong>{result.ip}</strong>
                {place ? <small>{place}</small> : null}
              </div>
              <button type="button" className="hero-lookup-copy" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
            </div>
            <dl className="hero-lookup-grid">
              {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd title={value}>{value}</dd></div>)}
            </dl>
          </> : null}
          {!error && !result ? <p className="hero-lookup-empty">{loading ? "Finding your IP…" : "Type an IP address to see its location and ISP, or a product name to find it in the store."}</p> : null}
        </>}
      </div>
    </section>
  );
}
