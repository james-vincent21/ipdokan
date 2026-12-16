import { ProxyCategoryPage, pageMetadata } from "@/components/seo/seo-pages";

// Text, title and description: Admin → SEO → "isp-proxy" (defaults in lib/seo-content.mjs).
export const dynamic = "force-dynamic";
export const generateMetadata = () => pageMetadata("isp-proxy");

export default function Page() {
  return <ProxyCategoryPage pageKey="isp-proxy" />;
}
