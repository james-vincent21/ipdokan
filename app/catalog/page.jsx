import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { ProductCatalogPage } from "@/components/sections/product-catalog-page";
import { JsonLd, SeoContent } from "@/components/seo/seo-content";
import { loadPageSeo, loadProducts, loadProxyTypes, lowestPrices, seoMetadata } from "@/lib/seo";
import { breadcrumbs, collectionPage, customSchema, faqPage } from "@/lib/structured-data";
import { productHref } from "@/lib/proxy-links";
import "@/styles/seo-pages.css";

// Title, description, H1, intro and text: Admin → SEO → All products (Catalog).
// Old /catalog?category=… links are sent to the category pages by proxy.js.
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return seoMetadata(await loadPageSeo("catalog"), "/catalog");
}

export default async function CatalogPage() {
  const [seo, products, proxyTypes] = await Promise.all([loadPageSeo("catalog"), loadProducts(), loadProxyTypes()]);
  const prices = lowestPrices(products, proxyTypes);
  const crumbs = [{ name: "Home", path: "/" }, { name: "All Products", path: "/catalog" }];
  // Supplier products merged into a category page appear once, under that page's address.
  const listed = [...new Map((products || []).map((product) => [productHref(product), product])).entries()];
  return <><SiteHeader />
    <ProductCatalogPage initialProducts={products || null} heading={{ h1: seo.h1, intro: seo.intro }}>
      <section className="seo-page catalog-seo" aria-label="About our plans"><div className="seo-shell"><SeoContent content={seo.content} context={{ prices, faq: seo.faq, faqTitle: seo.faqTitle }} /></div></section>
    </ProductCatalogPage>
    <JsonLd data={[collectionPage({ name: seo.h1, description: seo.description, path: "/catalog", items: listed.map(([path, product]) => ({ name: product.name, path })) }), breadcrumbs(crumbs), faqPage(seo.faq), ...customSchema(seo.schema)]} />
    <SiteFooter /></>;
}
