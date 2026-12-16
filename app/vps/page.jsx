import { ProductCategoryPage, pageMetadata } from "@/components/seo/seo-pages";

// Text, title and description: Admin → SEO → "vps" (defaults in lib/seo-content.mjs).
export const dynamic = "force-dynamic";
export const generateMetadata = () => pageMetadata("vps");

export default function Page() {
  return <ProductCategoryPage pageKey="vps" />;
}
