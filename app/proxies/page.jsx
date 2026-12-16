import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { ProxyStore } from "@/components/sections/proxy-store";
import { JsonLd, SeoContent, SeoHeader } from "@/components/seo/seo-content";
import { loadPageSeo, loadProducts, loadProxyTypes, lowestPrices, seoMetadata } from "@/lib/seo";
import { breadcrumbs, customSchema, faqPage, webPage } from "@/lib/structured-data";
import "@/styles/seo-pages.css";

// The proxy-type comparison hub with the full order box. Old /proxies?type=… links go to the type pages (proxy.js).
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return seoMetadata(await loadPageSeo("proxies"), "/proxies");
}

export default async function ProxiesPage() {
  const [seo, products, proxyTypes] = await Promise.all([loadPageSeo("proxies"), loadProducts(), loadProxyTypes()]);
  const prices = lowestPrices(products, proxyTypes);
  const crumbs = [{ name: "Home", path: "/" }, { name: "Proxies", path: "/proxies" }];
  return <><SiteHeader /><main className="seo-page">
    <div className="seo-shell"><SeoHeader crumbs={crumbs} h1={seo.h1} intro={seo.intro} prices={prices} /></div>
    <div className="seo-order" id="order"><ProxyStore /></div>
    <div className="seo-shell"><SeoContent content={seo.content} context={{ prices, faq: seo.faq, faqTitle: seo.faqTitle }} /></div>
  </main>
  <JsonLd data={[webPage("WebPage", { name: seo.h1, description: seo.description, path: "/proxies" }), breadcrumbs(crumbs), faqPage(seo.faq), ...customSchema(seo.schema)]} />
  <SiteFooter /></>;
}
