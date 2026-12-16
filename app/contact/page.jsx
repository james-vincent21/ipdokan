import { StaticSeoPage, pageMetadata } from "@/components/seo/seo-pages";

// Text, title and description: Admin → SEO → "contact" (defaults in lib/seo-content.mjs).
export const dynamic = "force-dynamic";
export const generateMetadata = () => pageMetadata("contact");

export default function Page() {
  return <StaticSeoPage pageKey="contact" />;
}
