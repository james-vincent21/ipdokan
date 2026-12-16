import Link from "next/link";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import "@/styles/seo-pages.css";
import BrandLogo from "@/components/ui/brand-logo";

export const metadata = { title: { absolute: "Page not found | IP DOKAN" }, robots: { index: false, follow: true } };

const LINKS = [["ISP Proxy", "/isp-proxy"], ["Static Residential Proxy", "/static-residential-proxy"], ["Private Proxy", "/private-proxy"], ["Discount Proxy Panels", "/discount-proxy-panel"], ["All Proxy Plans", "/catalog"], ["Contact support", "/contact"]];

export default function NotFound() {
  return <><SiteHeader /><main className="not-found-page">
    <div>
      <BrandLogo className="nf-logo" />
      <h1>Page not found</h1>
      <p>The page you are looking for has moved or no longer exists. These pages may help:</p>
      <ul className="not-found-links">{LINKS.map(([label, href]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
    </div>
  </main><SiteFooter /></>;
}
