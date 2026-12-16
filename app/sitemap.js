import { SITE_URL } from "@/lib/site";
import { getJson } from "@/lib/server-api";
import { SEO_PAGES } from "@/lib/seo-content.mjs";

// sitemap.xml: every public page, product and blog post. Built on each request from the API, so new
// products and posts appear automatically. Pages marked noindex in Admin → SEO are left out, and so are
// product categories that have no products yet (VPS, Dedicated Servers).
export const dynamic = "force-dynamic";

const PRIORITY = { home: 1, catalog: 0.9, proxies: 0.9, "isp-proxy": 0.9, "private-proxy": 0.9, "static-residential-proxy": 0.9, "discount-proxy-panel": 0.9, vps: 0.6, "dedicated-servers": 0.6, blog: 0.7 };

export default async function sitemap() {
  const data = await getJson("/seo/sitemap");
  const now = new Date();
  const counts = Object.fromEntries(Object.entries(data?.categoryCounts || {}).map(([name, count]) => [name.toLowerCase(), count]));
  const pages = Object.entries(SEO_PAGES).filter(([key, page]) => {
    if (data?.pages?.[key]?.noindex) return false;
    if (page.category && (key === "vps" || key === "dedicated-servers")) return Boolean(counts[page.category.toLowerCase()]);
    return true;
  }).map(([key, page]) => ({
    url: page.path === "/" ? `${SITE_URL}/` : `${SITE_URL}${page.path}`,
    lastModified: data?.pages?.[key]?.updatedAt ? new Date(data.pages[key].updatedAt) : now,
    changeFrequency: PRIORITY[key] >= 0.9 ? "daily" : "monthly",
    priority: PRIORITY[key] ?? 0.4,
  }));
  const products = (data?.products || []).map((item) => ({ url: `${SITE_URL}${item.path}`, lastModified: item.updatedAt ? new Date(item.updatedAt) : now, changeFrequency: "weekly", priority: 0.8 }));
  const posts = (data?.posts || []).map((item) => ({ url: `${SITE_URL}${item.path}`, lastModified: item.updatedAt ? new Date(item.updatedAt) : now, changeFrequency: "monthly", priority: 0.6 }));
  return [...pages, ...products, ...posts];
}
