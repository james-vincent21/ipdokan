import { CATEGORY_PAGES, PROXY_TYPE_PAGES, PROXY_TYPE_REDIRECTS } from "./seo-routes.mjs";

// One rule for every link on the site. Categories and proxy types have their own pages
// (/isp-proxy, /private-proxy, …); products open /product/<slug> (or /product/<id> until a slug is set).
export const proxyStoreHref = (type) => PROXY_TYPE_PAGES[type] || `/proxies?type=${encodeURIComponent(type)}`;

export function categoryHref(category) {
  return CATEGORY_PAGES[String(category || "").trim().toLowerCase()] || `/catalog?category=${encodeURIComponent(category || "")}`;
}

export function productHref(product) {
  if (product?.proxyType && PROXY_TYPE_REDIRECTS[product.proxyType]) return PROXY_TYPE_REDIRECTS[product.proxyType];
  if (product?.slug) return `/product/${encodeURIComponent(product.slug)}`;
  if (product?.proxyType) return proxyStoreHref(product.proxyType);
  return product?.id ? `/product/${encodeURIComponent(product.id)}` : "/catalog";
}
