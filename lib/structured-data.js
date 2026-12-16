// schema.org JSON-LD builders. Every value comes from what the page itself shows.
import { SITE_NAME, SITE_URL, SOCIAL_LINKS } from "./site";

const url = (path) => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path === "/" ? "/" : path}`);
// Page text may hold [links](/x) and **bold**; schema wants plain text.
export const plainText = (text) => String(text || "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\{\{[^}]+\}\}/g, "").trim();

export const SUPPORT_EMAIL = "admin@ipdokan.com";
export const TELEGRAM_URL = "https://t.me/IpDokan";

export function organization() {
  return {
    "@context": "https://schema.org", "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: SITE_NAME, alternateName: ["IPDokan", "IP Dokan"],
    url: `${SITE_URL}/`, logo: `${SITE_URL}/icon.png`, email: SUPPORT_EMAIL, sameAs: Object.values(SOCIAL_LINKS).filter(Boolean),
    contactPoint: [{ "@type": "ContactPoint", contactType: "customer support", email: SUPPORT_EMAIL, url: TELEGRAM_URL, availableLanguage: ["English", "Bengali"], areaServed: "BD" }],
  };
}

export function website() {
  return { "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: SITE_NAME, alternateName: ["IPDokan", "IP Dokan"], url: `${SITE_URL}/`, publisher: { "@id": `${SITE_URL}/#organization` } };
}

export function breadcrumbs(items) {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: url(item.path) })) };
}

export function faqPage(faq) {
  const items = (faq || []).filter((item) => item.q && item.a);
  if (!items.length) return null;
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map((item) => ({ "@type": "Question", name: plainText(item.q), acceptedAnswer: { "@type": "Answer", text: plainText(item.a) } })) };
}

export function webPage(type, { name, description, path }) {
  return { "@context": "https://schema.org", "@type": type, name, description: description || undefined, url: url(path), isPartOf: { "@id": `${SITE_URL}/#website` } };
}

export function collectionPage({ name, description, path, items }) {
  return {
    ...webPage("CollectionPage", { name, description, path }),
    mainEntity: { "@type": "ItemList", numberOfItems: items.length, itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, url: url(item.path) })) },
  };
}

// Product with its plans as offers (BDT prices that are set; a price of 0 means "contact admin").
export function productSchema({ name, description, path, image, sku, brand, rows, rating, reviewCount }) {
  const priced = (rows || []).filter((row) => row.priceBdt > 0);
  if (!priced.length) return null;
  const inStock = priced.some((row) => row.available);
  const availability = inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
  const prices = priced.map((row) => row.priceBdt);
  const offers = priced.length === 1
    ? { "@type": "Offer", price: prices[0], priceCurrency: "BDT", availability, url: url(path), seller: { "@id": `${SITE_URL}/#organization` } }
    : { "@type": "AggregateOffer", lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: priced.length, priceCurrency: "BDT", availability, url: url(path), seller: { "@id": `${SITE_URL}/#organization` } };
  return {
    "@context": "https://schema.org", "@type": "Product", name, description: plainText(description) || undefined, url: url(path),
    image: image ? [image] : [`${SITE_URL}/icon.png`], sku: sku || undefined, brand: { "@type": "Brand", name: brand || SITE_NAME }, offers,
    ...(rating > 0 && reviewCount > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: Number(rating).toFixed(1), reviewCount } } : {}),
  };
}

export function blogPosting(post, path) {
  return {
    "@context": "https://schema.org", "@type": "BlogPosting", headline: post.title, description: post.metaDescription || post.excerpt || undefined,
    image: post.coverImage ? [post.coverImage] : undefined, datePublished: post.publishedAt, dateModified: post.updatedAt || post.publishedAt,
    author: post.authorName ? { "@type": "Person", name: post.authorName } : { "@type": "Organization", name: SITE_NAME, url: `${SITE_URL}/` },
    publisher: { "@id": `${SITE_URL}/#organization` }, mainEntityOfPage: url(path),
  };
}

// The admin's own JSON-LD (Admin → SEO → Schema), parsed; invalid JSON is skipped.
export function customSchema(text) {
  if (!text) return [];
  try {
    const value = JSON.parse(text);
    return (Array.isArray(value) ? value : [value]).filter((item) => item && typeof item === "object");
  } catch { return []; }
}
