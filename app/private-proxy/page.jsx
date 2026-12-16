import { ProxyCategoryPage, pageMetadata } from "@/components/seo/seo-pages";

// Text, title and description: Admin → SEO → "private-proxy" (defaults in lib/seo-content.mjs).
export const dynamic = "force-dynamic";
export const generateMetadata = () => pageMetadata("private-proxy");

export default function Page() {
  return <ProxyCategoryPage pageKey="private-proxy" />;
}
