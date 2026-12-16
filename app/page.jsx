import { SiteHeader } from "@/components/layout/site-header";
import { HeroSection } from "@/components/sections/hero-section";
import { ServiceCatalog } from "@/components/sections/service-catalog";
import { TrustAbout } from "@/components/sections/trust-about";
import { SupportChat } from "@/components/ui/support-chat";
import { StrategicPartners } from "@/components/sections/strategic-partners";
import { ServicesOverview } from "@/components/sections/services-overview";
import { TelegramBotCta } from "@/components/sections/telegram-bot-cta";
import { SiteFooter } from "@/components/layout/site-footer";
import { AgenticBuild } from "@/components/sections/agentic-build";
import { JsonLd, SeoContent } from "@/components/seo/seo-content";
import { loadPageSeo, loadProducts, loadProxyTypes, lowestPrices, seoMetadata } from "@/lib/seo";
import { customSchema, faqPage } from "@/lib/structured-data";
import "@/styles/seo-pages.css";

// Blocks that build themselves as they scroll into view (their children are the pieces).
const BUILD_BLOCKS = [
  "#products .services-heading",
  "#products .popular-products",
  "#products .services-grid",
  "#products .services-note",
  "#about .trust-feature-grid",
  "#about .trust-about-copy",
  ".strategic-partners-inner",
  ".services-overview-heading",
  ".services-overview-grid",
  "#support .telegram-bot-copy",
  "#support .telegram-device-scene",
];

// Title, description, H1, intro and the text sections: Admin → SEO → Homepage.
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return seoMetadata(await loadPageSeo("home"), "/");
}

export default async function HomePage() {
  const [seo, products, proxyTypes] = await Promise.all([loadPageSeo("home"), loadProducts(), loadProxyTypes()]);
  const prices = lowestPrices(products, proxyTypes);
  return (
    <>
      <SiteHeader />
      <main className="main-container">
        <HeroSection h1={seo.h1} intro={seo.intro} />
        <ServiceCatalog />
        <TrustAbout />
      </main>
      <SupportChat />
      <StrategicPartners />
      <ServicesOverview />
      {/* Server-rendered text and links to every proxy page, for visitors and search engines. */}
      <section className="home-seo seo-page" aria-label="Proxy types, how to buy and FAQ">
        <div className="seo-shell"><SeoContent content={seo.content} context={{ prices, faq: seo.faq, faqTitle: seo.faqTitle }} /></div>
      </section>
      <JsonLd data={[faqPage(seo.faq), ...customSchema(seo.schema)]} />
      <TelegramBotCta />
      <SiteFooter />
      <AgenticBuild blocks={BUILD_BLOCKS} />
    </>
  );
}
