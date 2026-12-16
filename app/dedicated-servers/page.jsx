import { ProductCategoryPage, pageMetadata } from "@/components/seo/seo-pages";

// Text, title and description: Admin → SEO → "dedicated-servers" (defaults in lib/seo-content.mjs).
export const dynamic = "force-dynamic";
export const generateMetadata = () => pageMetadata("dedicated-servers");

export default function Page() {
  return <ProductCategoryPage pageKey="dedicated-servers" />;
}
