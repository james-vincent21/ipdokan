import { NextResponse } from "next/server";
import { CATEGORY_PAGES, PROXY_TYPE_PAGES } from "./lib/seo-routes.mjs";

// Permanent (301) redirects from the old addresses to the pages in the SEO sheet:
//   /catalog?category=Discount%20Proxy%20Panel → /discount-proxy-panel (and the other categories)
//   /proxies?type=isp → /isp-proxy (and the other proxy types)
//   /product/<id> → /product/<slug>, or the category page a product was merged into
const API = (process.env.API_INTERNAL_URL || `http://127.0.0.1:${process.env.API_PORT || 4000}`).replace(/\/+$/, "");

function moved(request, pathname) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  return NextResponse.redirect(url, 301);
}

export async function proxy(request) {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname === "/catalog") {
    const target = CATEGORY_PAGES[String(searchParams.get("category") || "").trim().toLowerCase()];
    if (target) return moved(request, target);
  }
  if (pathname === "/proxies") {
    const target = PROXY_TYPE_PAGES[String(searchParams.get("type") || "").trim().toLowerCase()];
    if (target) return moved(request, target);
  }
  const id = pathname.match(/^\/product\/([a-f0-9]{24})\/?$/i)?.[1];
  if (id) {
    try {
      const response = await fetch(`${API}/api/seo/products/${id}`, { cache: "no-store", signal: AbortSignal.timeout(4000) });
      if (response.ok) {
        const { redirect } = await response.json();
        if (typeof redirect === "string" && redirect.startsWith("/")) return moved(request, redirect);
      }
    } catch {
      // The page itself redirects too, so a slow API only costs the 301 status.
    }
  }
  return NextResponse.next();
}

export const config = { matcher: ["/catalog", "/proxies", "/product/:id"] };
