import { StaticSeoPage, pageMetadata } from "@/components/seo/seo-pages";

// Text, title and description: Admin → SEO → "terms" (defaults in lib/seo-content.mjs).
export const dynamic = "force-dynamic";
export const generateMetadata = () => pageMetadata("terms");

export default function Page() {
  return <StaticSeoPage pageKey="terms" />;
}
