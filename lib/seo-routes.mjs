// New page addresses from the SEO sheet. Small on purpose: client components import it for links.

// Supplier proxy types whose product page is merged into a category page (301).
export const PROXY_TYPE_REDIRECTS = { "static-residential": "/static-residential-proxy", datacenter: "/private-proxy" };

// Product categories that have their own page (old /catalog?category=… links redirect there).
export const CATEGORY_PAGES = {
  "discount proxy panel": "/discount-proxy-panel",
  "monthly isp proxy": "/isp-proxy",
  "private proxy": "/private-proxy",
  "residential static proxy": "/static-residential-proxy",
  vps: "/vps",
  "dedicated servers": "/dedicated-servers",
};

// Old /proxies?type=… links.
export const PROXY_TYPE_PAGES = { isp: "/isp-proxy", "premium-isp": "/isp-proxy", datacenter: "/private-proxy", "static-residential": "/static-residential-proxy" };

// Turns text into a URL slug: "9Proxy IP" → "9proxy-ip".
export function slugify(text) {
  return String(text || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}
