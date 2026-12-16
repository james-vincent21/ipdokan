import { StaticSeoPage, pageMetadata } from "@/components/seo/seo-pages";

// Text, title and description: Admin → SEO → "privacy-policy" (defaults in lib/seo-content.mjs).
export const dynamic = "force-dynamic";
export const generateMetadata = () => pageMetadata("privacy-policy");

export default function Page() {
  return <StaticSeoPage pageKey="privacy-policy" />;
}
