import "@/styles/globals.css";
import "@/styles/theme-light.css";
import "@/styles/theme-dark.css";
import "@/styles/buttons.css";
import Script from "next/script";
import { DEFAULT_THEME, THEME_SCRIPT } from "@/components/layout/theme-toggle";
import { CardTilt } from "@/components/ui/card-tilt";
import { DevModeBanner } from "@/components/layout/dev-mode-banner";
import { Toaster } from "@/components/layout/toaster";
import { TwoFactorPrompt } from "@/components/ui/two-factor";
import { ActivityTracker } from "@/components/layout/activity-tracker";
import { PRELOADER_HEAD_SCRIPT, SitePreloader } from "@/components/layout/site-preloader";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { organization, website } from "@/lib/structured-data";

// The tab icon, Apple home-screen icon and /favicon.ico come from app/icon.png, app/apple-icon.png
// and app/favicon.ico (Next.js adds their <link> tags).
export const metadata = {
  metadataBase: new URL(SITE_URL),
  // Pages give their full title (it already ends with "| IP DOKAN"), so the brand is never repeated.
  title: { default: "Buy ISP & Residential Proxy in Bangladesh | IP DOKAN", template: "%s" },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: { type: "website", siteName: SITE_NAME, title: "Buy ISP & Residential Proxy in Bangladesh | IP DOKAN", description: SITE_DESCRIPTION, images: [{ url: "/icon.png", width: 512, height: 512, alt: SITE_NAME }] },
  twitter: { card: "summary", title: "Buy ISP & Residential Proxy in Bangladesh | IP DOKAN", description: SITE_DESCRIPTION, images: ["/icon.png"] },
  // Google Search Console ownership check.
  verification: { google: "qe5hHxTKkAHOP_RoW4H_xK-hVJqIrh3Hq8tppfvYPFU" },
};

// Google Tag Manager container (it loads GA4).
const GTM_ID = "GTM-N962ML9P";
const GTM_SCRIPT = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});`;

// Tells Google the site's name, logo and support contact (shown next to the site in search results).
const STRUCTURED_DATA = [website(), organization()];

export default function RootLayout({ children }) {
  return (
    <html lang="bn" data-theme={DEFAULT_THEME} suppressHydrationWarning>
      <head>
        {/* The logo is the first thing on the loading screen and in the header: fetch it first. */}
        <link rel="preload" as="image" href="/ip-dokan-logo.svg" fetchPriority="high" />
        <link rel="preload" as="image" href="/ip-dokan-logo-dark.svg" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, "\\u003c") }} />
      </head>
      <body>
        <noscript><iframe src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`} height="0" width="0" style={{ display: "none", visibility: "hidden" }} /></noscript>
        {/* Use Next Script so these snippets are handled by the App Router script loader. */}
        <Script id="theme-bootstrap" strategy="beforeInteractive">{THEME_SCRIPT}</Script>
        <Script id="preloader-head" strategy="beforeInteractive">{PRELOADER_HEAD_SCRIPT}</Script>
        <Script id="gtm-init" strategy="beforeInteractive">{GTM_SCRIPT}</Script>
        <Script id="gtm-loader" src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`} strategy="afterInteractive" />
        <SitePreloader /><DevModeBanner />{children}<CardTilt /><Toaster /><TwoFactorPrompt /><ActivityTracker /></body>
    </html>
  );
}
