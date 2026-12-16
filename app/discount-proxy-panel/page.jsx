import { ProductCategoryPage, pageMetadata } from "@/components/seo/seo-pages";

// Text, title and description: Admin → SEO → "discount-proxy-panel" (defaults in lib/seo-content.mjs).
export const dynamic = "force-dynamic";
export const generateMetadata = () => pageMetadata("discount-proxy-panel");

export default function Page() {
  return <ProductCategoryPage pageKey="discount-proxy-panel" />;
}
