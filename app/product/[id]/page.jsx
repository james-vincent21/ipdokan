import { notFound, permanentRedirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { CheckoutPage } from "@/components/sections/checkout-page";
import { ProxyStore } from "@/components/sections/proxy-store";
import { JsonLd, SeoContent, SeoHeader } from "@/components/seo/seo-content";
import { loadProductPage, loadProducts, loadProxyTypes, lowestPrices, productRows, proxyTypeRows, seoMetadata } from "@/lib/seo";
import { breadcrumbs, customSchema, faqPage, productSchema } from "@/lib/structured-data";
import { categoryHref } from "@/lib/proxy-links";
import "@/styles/seo-pages.css";

// /product/<slug> (or /product/<id> until a slug is set in Admin → SEO).
// Title, description, H1, intro, text, FAQ and schema: Admin → SEO → Products.
export const dynamic = "force-dynamic";

const pagePath = (product) => `/product/${product.slug || product.id}`;

export async function generateMetadata({ params }) {
  const { id } = await params;
  const page = await loadProductPage(id);
  if (!page) return { title: { absolute: "Product | IP DOKAN" }, robots: { index: false, follow: true } };
  return seoMetadata(page.seo, pagePath(page.product), { image: page.product.imageUrl || undefined });
}

export default async function ProductPage({ params }) {
  const { id } = await params;
  const page = await loadProductPage(id);
  if (page === null) notFound();
  // Old id addresses and merged products move permanently (proxy.js usually answers these first).
  if (page?.redirect) permanentRedirect(page.redirect);
  if (!page) return <><SiteHeader /><main className="seo-page"><div className="seo-shell"><p className="seo-note" role="alert">This product could not be loaded right now. Please refresh in a moment.</p></div></main><SiteFooter /></>;

  const { product, seo, proxyType } = page;
  const path = pagePath(product);
  const crumbs = [{ name: "Home", path: "/" }, { name: product.category || "Products", path: categoryHref(product.category) }, { name: seo.h1, path }];
  const [products, proxyTypes] = await Promise.all([loadProducts(), proxyType ? loadProxyTypes() : null]);
  const prices = lowestPrices(products, proxyTypes || []);
  const type = proxyType ? (proxyTypes || []).find((item) => item.slug === proxyType) : null;
  const rows = type ? proxyTypeRows(type) : productRows(product);
  const text = <SeoContent content={seo.content} context={{ prices, plans: { default: rows }, faq: seo.faq, faqTitle: seo.faqTitle }} />;
  const schema = [
    productSchema({ name: seo.h1, description: seo.intro || product.description, path, image: product.imageUrl, sku: product.codeNumber, brand: product.brand, rows, rating: product.rating, reviewCount: product.reviewCount }),
    breadcrumbs(crumbs), faqPage(seo.faq), ...customSchema(seo.schema),
  ];

  // API proxies (ISP Transit, Premium ISP): the order box with location and provider choice.
  if (proxyType) return <><SiteHeader /><main className="seo-page">
    <div className="seo-shell"><SeoHeader crumbs={crumbs} h1={seo.h1} intro={seo.intro} prices={prices} /></div>
    <div className="seo-order" id="order"><ProxyStore onlyTypes={[proxyType]} initialType={proxyType} /></div>
    <div className="seo-shell">{text}</div>
  </main><JsonLd data={schema} /><SiteFooter /></>;

  return <><SiteHeader />
    <CheckoutPage initialProducts={products || null} productId={String(product.id)} heading={{ h1: seo.h1, intro: seo.intro }}>
      <section className="seo-page product-seo" id="details" aria-label={`About ${seo.h1}`}><div className="seo-shell">{text}</div></section>
    </CheckoutPage>
    <JsonLd data={schema} />
    <SiteFooter /></>;
}
