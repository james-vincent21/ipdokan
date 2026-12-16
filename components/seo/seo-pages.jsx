import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { ProxyStore } from "@/components/sections/proxy-store";
import { JsonLd, ProductCards, SeoContent, SeoHeader } from "@/components/seo/seo-content";
import { loadPageSeo, loadProducts, loadProxyTypes, lowestPrices, proxyTypeRows, seoMetadata } from "@/lib/seo";
import { breadcrumbs, collectionPage, customSchema, faqPage, organization, productSchema, webPage } from "@/lib/structured-data";
import { productHref } from "@/lib/proxy-links";
import "@/styles/seo-pages.css";

const HOME = { name: "Home", path: "/" };

const inCategory = (category) => (product) => String(product.category || "").trim().toLowerCase() === String(category).toLowerCase();

export async function pageMetadata(key) {
  const seo = await loadPageSeo(key);
  // A product category with no products yet (VPS, Dedicated Servers) stays out of search results.
  if (seo.category && seo.content.includes("{{products}}")) {
    const products = await loadProducts();
    if (Array.isArray(products) && !products.some(inCategory(seo.category))) return seoMetadata({ ...seo, noindex: true }, seo.path);
  }
  return seoMetadata(seo, seo.path);
}

// Category of shop products (Discount Proxy Panel, VPS, Dedicated Servers): product cards + text.
export async function ProductCategoryPage({ pageKey }) {
  const [seo, products, proxyTypes] = await Promise.all([loadPageSeo(pageKey), loadProducts(), loadProxyTypes()]);
  const items = (products || []).filter(inCategory(seo.category)).sort((a, b) => a.name.localeCompare(b.name));
  const prices = lowestPrices(products, proxyTypes);
  const crumbs = [HOME, { name: "All Products", path: "/catalog" }, { name: seo.h1, path: seo.path }];
  const cards = <ProductCards products={items} emptyText={products === undefined ? "Products could not be loaded right now. Please refresh in a moment." : "No products are available in this category yet. Check back soon."} />;
  return <><SiteHeader /><main className="seo-page">
    <div className="seo-shell">
      <SeoHeader crumbs={crumbs} h1={seo.h1} intro={seo.intro} prices={prices} />
      <SeoContent content={seo.content} context={{ prices, products: cards, faq: seo.faq, faqTitle: seo.faqTitle }} />
    </div>
  </main>
  <JsonLd data={[
    collectionPage({ name: seo.h1, description: seo.description, path: seo.path, items: items.map((product) => ({ name: product.name, path: productHref(product) })) }),
    breadcrumbs(crumbs), faqPage(seo.faq), ...customSchema(seo.schema),
  ]} />
  <SiteFooter /></>;
}

// A proxy type page (ISP, private datacenter, static residential): text + the live order box.
export async function ProxyCategoryPage({ pageKey }) {
  const [seo, products, proxyTypes] = await Promise.all([loadPageSeo(pageKey), loadProducts(), loadProxyTypes()]);
  const prices = lowestPrices(products, proxyTypes);
  const types = (proxyTypes || []).filter((type) => seo.proxyTypes.includes(type.slug));
  const plans = Object.fromEntries(types.map((type) => [type.slug, proxyTypeRows(type)]));
  const crumbs = [HOME, { name: "Proxies", path: "/proxies" }, { name: seo.h1.split(" – ")[0], path: seo.path }];
  // One proxy type: the page is that product. Several: a list of them.
  const typeProducts = (products || []).filter((product) => product.proxyType && seo.proxyTypes.includes(product.proxyType));
  const main = types.length === 1 ? productSchema({ name: seo.h1.split(" – ")[0], description: seo.intro, path: seo.path, brand: "IP DOKAN", sku: typeProducts[0]?.codeNumber, rows: plans[types[0].slug], rating: typeProducts[0]?.rating, reviewCount: typeProducts[0]?.reviewCount })
    : collectionPage({ name: seo.h1, description: seo.description, path: seo.path, items: typeProducts.map((product) => ({ name: product.name, path: productHref(product) })) });
  return <><SiteHeader /><main className="seo-page">
    <div className="seo-shell"><SeoHeader crumbs={crumbs} h1={seo.h1} intro={seo.intro} prices={prices} /></div>
    <div className="seo-order" id="order"><ProxyStore onlyTypes={seo.proxyTypes} initialType={seo.proxyTypes[0]} /></div>
    <div className="seo-shell"><SeoContent content={seo.content} context={{ prices, plans: { default: plans[seo.proxyTypes[0]], ...plans }, faq: seo.faq, faqTitle: seo.faqTitle }} /></div>
  </main>
  <JsonLd data={[main, breadcrumbs(crumbs), faqPage(seo.faq), ...customSchema(seo.schema)]} />
  <SiteFooter /></>;
}

const STATIC_TYPES = { about: "AboutPage", contact: "ContactPage" };

// About, contact and policy pages: heading + text.
export async function StaticSeoPage({ pageKey }) {
  const seo = await loadPageSeo(pageKey);
  const crumbs = [HOME, { name: seo.h1, path: seo.path }];
  const type = STATIC_TYPES[pageKey] || "WebPage";
  const page = { ...webPage(type, { name: seo.h1, description: seo.description, path: seo.path }), ...(type !== "WebPage" ? { about: { "@id": organization()["@id"] } } : {}) };
  return <><SiteHeader /><main className="seo-page">
    <div className="seo-shell is-narrow">
      <SeoHeader crumbs={crumbs} h1={seo.h1} intro={seo.intro} />
      <SeoContent content={seo.content} context={{ faq: seo.faq, faqTitle: seo.faqTitle }} />
    </div>
  </main>
  {/* The Organization itself (with contactPoint) is in the root layout on every page. */}
  <JsonLd data={[page, breadcrumbs(crumbs), faqPage(seo.faq), ...customSchema(seo.schema)]} />
  <SiteFooter /></>;
}
