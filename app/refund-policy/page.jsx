import { StaticSeoPage, pageMetadata } from "@/components/seo/seo-pages";

// Text, title and description: Admin → SEO → "refund-policy" (defaults in lib/seo-content.mjs).
export const dynamic = "force-dynamic";
export const generateMetadata = () => pageMetadata("refund-policy");

export default function Page() {
  return <StaticSeoPage pageKey="refund-policy" />;
}
