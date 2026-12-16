import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { BinancePayPage } from "@/components/sections/binance-pay-page";

export const metadata = { title: "Pay with Binance Pay | IP DOKAN", description: "Complete your order with Binance Pay.", robots: { index: false, follow: false } };

export default function BinancePayRoute() {
  return <><SiteHeader /><BinancePayPage /><SiteFooter /></>;
}
