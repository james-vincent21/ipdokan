import { ProxyCategoryPage, pageMetadata } from "@/components/seo/seo-pages";

// Text, title and description: Admin → SEO → "static-residential-proxy" (defaults in lib/seo-content.mjs).
export const dynamic = "force-dynamic";
export const generateMetadata = () => pageMetadata("static-residential-proxy");

export default function Page() {
  return <ProxyCategoryPage pageKey="static-residential-proxy" />;
}
