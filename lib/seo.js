// Server-side SEO helpers: the page/product text (admin overrides over the sheet defaults),
// page metadata and live prices. Used only by server components.
import { cache } from "react";
import { getJson } from "./server-api";
import { SEO_FIELDS, SEO_PAGES, SEO_PRODUCTS } from "./seo-content.mjs";
import { SITE_NAME, SITE_URL } from "./site";

const DEFAULT_IMAGE = { url: "/icon.png", width: 512, height: 512, alt: SITE_NAME };

function pageDefaults(key) {
  const { label: _label, path: _path, schema: _schema, ...fields } = SEO_PAGES[key];
  return { canonical: "", schema: "", ogImage: "", imageAlt: "", noindex: false, ...fields };
}

function productDefaults(product) {
  const known = SEO_PRODUCTS[product.slug];
  const base = {
    focusKeyword: "", secondaryKeywords: "", title: `${product.name} – Buy in BDT | IP DOKAN`,
    description: String(product.description || "").replace(/\s+/g, " ").trim().slice(0, 155),
    canonical: "", h1: product.name, intro: product.description || "", content: "", faqTitle: `${product.name} FAQ`, faq: [],
    schema: "", ogImage: "", imageAlt: product.name, noindex: false,
  };
  if (!known) return base;
  const { match: _match, name: _name, brand: _brand, ...fields } = known;
  return { ...base, ...fields, imageAlt: fields.h1 || product.name };
}

// Saved admin values win; empty ones fall back to the default. A saved FAQ list (even empty) replaces the default.
export function mergeSeo(defaults, saved) {
  const result = { ...defaults };
  if (!saved) return result;
  for (const key of SEO_FIELDS) {
    if (key === "faq") { if (Array.isArray(saved.faq)) result.faq = saved.faq; continue; }
    if (key === "noindex") { result.noindex = Boolean(saved.noindex || defaults.noindex); continue; }
    if (typeof saved[key] === "string" && saved[key].trim()) result[key] = saved[key];
  }
  return result;
}

// cache(): metadata and the page share one API call per request.
export const loadPageSeo = cache(async (key) => {
  const result = await getJson(`/seo/pages/${encodeURIComponent(key)}`);
  return { ...mergeSeo(pageDefaults(key), result?.seo), key, path: SEO_PAGES[key].path, category: SEO_PAGES[key].category || "", proxyTypes: SEO_PAGES[key].proxyTypes || [] };
});

// null: no such product. undefined: the API could not be reached.
export const loadProductPage = cache(async (ref) => {
  const result = await getJson(`/seo/products/${encodeURIComponent(ref)}`);
  if (!result) return result;
  const product = result.product;
  const known = SEO_PRODUCTS[product.slug];
  return { product, redirect: result.redirect || "", updatedAt: result.updatedAt, proxyType: known?.proxyType || (product.instantDelivery ? product.proxyType : ""), seo: mergeSeo(productDefaults(product), result.seo) };
});

export const loadProducts = cache(async () => (await getJson("/products"))?.products);
export const loadProxyTypes = cache(async () => (await getJson("/proxies"))?.types);

// Metadata for a page. `path` is the page's own address (the canonical unless an admin set another).
export function seoMetadata(seo, path, { type = "website", image } = {}) {
  const canonical = seo.canonical || path;
  const images = seo.ogImage ? [{ url: seo.ogImage, alt: seo.imageAlt || seo.h1 || SITE_NAME }] : image ? [{ url: image, alt: seo.imageAlt || seo.h1 || SITE_NAME }] : [DEFAULT_IMAGE];
  return {
    title: { absolute: seo.title },
    description: seo.description || undefined,
    alternates: { canonical },
    robots: seo.noindex ? { index: false, follow: true } : undefined,
    openGraph: { type, url: canonical, siteName: SITE_NAME, title: seo.title, description: seo.description || undefined, images },
    twitter: { card: seo.ogImage || image ? "summary_large_image" : "summary", title: seo.title, description: seo.description || undefined, images: images.map((item) => item.url) },
  };
}

// Pages people should not find in search results (accounts, checkout, admin).
export const PRIVATE_ROBOTS = { index: false, follow: false };

export const absoluteUrl = (path) => /^https?:\/\//.test(path) ? path : `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

// Lowest BDT price per proxy type, and for discount panel packs, for {{price:…}} in page text.
export function lowestPrices(products = [], proxyTypes = []) {
  const prices = {};
  for (const type of proxyTypes || []) {
    const values = (type.plans || []).map((plan) => Number(plan.priceBdt)).filter((value) => value > 0);
    if (values.length) prices[type.slug] = Math.min(...values);
  }
  const panel = (products || []).filter((product) => String(product.category).toLowerCase() === "discount proxy panel")
    .flatMap((product) => product.variants?.length ? product.variants.map((variant) => Number(variant.priceBdt)) : [Number(product.priceBdt)]).filter((value) => value > 0);
  if (panel.length) prices.discount = Math.min(...panel);
  return prices;
}

export function formatBdt(amount) {
  return `৳${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function formatUsd(amount) {
  return `$${Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Plan rows of a proxy type (supplier plans) for the plan table.
export function proxyTypeRows(type) {
  return (type?.plans || []).map((plan) => ({ name: plan.name, ips: plan.ips || 1, priceBdt: Number(plan.priceBdt) || 0, priceUsd: Number(plan.priceUsd) || 0, available: true }));
}

// Plan rows of a product (its variants, or the product itself).
export function productRows(product) {
  if (!product) return [];
  const list = product.variants?.length ? product.variants : [{ name: product.name, priceBdt: product.priceBdt, priceUsd: product.priceUsd ?? product.price, available: product.available, ips: 0 }];
  return list.map((item) => ({ name: item.name, ips: item.ips || 0, priceBdt: Number(item.priceBdt) || 0, priceUsd: Number(item.priceUsd ?? item.price) || 0, available: Number(item.available) > 0 }));
}
