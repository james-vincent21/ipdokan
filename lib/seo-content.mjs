// Default SEO text for every public page and product, from the SEO team's per-page sheet.
// Admins can override any field in Admin → SEO; an empty saved field falls back to the value here.
// The backend imports this file too (admin SEO panel), so keep it plain data.
//
// `content` format (also used in the admin editor):
//   ## Heading / ### Sub-heading      - bullet lines        1. numbered lines
//   | a | b |  table rows (first row is the header)     [text](/link)  **bold**
//   {{plans}} plan table of this page's product, {{plans:<proxy type>}} of a proxy type,
//   {{products}} product cards, {{cta}} buy buttons, {{faq}} where the FAQ goes (otherwise at the end),
//   {{price:<isp|premium-isp|datacenter|static-residential|discount>}} lowest BDT price.
// A paragraph containing "[OWNER:" is hidden on the site until the owner fills it in.

export { CATEGORY_PAGES, PROXY_TYPE_PAGES, PROXY_TYPE_REDIRECTS, slugify } from "./seo-routes.mjs";

const PANEL_FAQ_HELP = "Message @IpDokan on Telegram with your order number and we will check it.";

function panelProduct({ name, brand, kind, count, intro, about, faq, sibling, title, description, focusKeyword, secondaryKeywords }) {
  const isIp = kind === "IP";
  return {
    name, brand, title, description, focusKeyword, secondaryKeywords, h1: name, intro,
    faqTitle: `${name} FAQ`,
    faq,
    content: [
      `## ${name} Plans and Prices`,
      "{{plans}}",
      `## About ${name}`,
      ...about,
      `## What You Get with ${name}`,
      [
        `- ${count} ${isIp ? "IP package" : "traffic"} sizes, from a small test pack to larger bundles`,
        isIp ? `- A set number of proxy IPs for your ${brand} account` : `- Residential traffic you use across ${brand}'s rotating IP pool`,
        "- Prices in BDT and USD, so you know the cost before you pay",
        "- Pay from your wallet with ZiniPay or Binance Pay, no international card needed",
        isIp ? `- Need traffic instead of fixed IPs? See [${sibling.name}](/product/${sibling.slug})` : `- Need a fixed number of IPs instead? See [${sibling.name}](/product/${sibling.slug})`,
      ].join("\n"),
      "## How to Order and Use It",
      [
        isIp ? "1. Choose a package from the plan table." : "1. Choose a GB size from the plan table.",
        "2. Pay from your IP DOKAN wallet in BDT or USD.",
        "3. Open your order to see the delivery details for your pack.",
        isIp ? `4. Use the IPs in your ${brand} dashboard.` : `4. Use the traffic in your ${brand} dashboard.`,
      ].join("\n"),
      "{{faq}}",
      "## You May Also Need",
      `[${sibling.name}](/product/${sibling.slug}) · [All discount panel packs](/discount-proxy-panel) · [Compare proxy types](/proxies)`,
    ].join("\n\n"),
  };
}

export const SEO_PAGES = {
  home: {
    label: "Homepage", path: "/", schema: "Organization + WebSite",
    title: "Buy ISP & Residential Proxy in Bangladesh | IP DOKAN",
    description: "Buy ISP, static residential and private proxies in Bangladesh and pay in BDT or USD. Proxies are ready 3–5 minutes after payment.",
    h1: "Buy Proxies – Ready in 3–5 Minutes",
    focusKeyword: "buy proxy in bangladesh",
    secondaryKeywords: "proxy price in bangladesh, proxy bd, proxy seller in bangladesh, proxy shop bd, প্রক্সি কিনুন, ipdokan",
    intro: "IP DOKAN sells static ISP, static residential and private datacenter proxies with US, UK and European IPs, plus discount packs for proxy panels such as 9Proxy, 711Proxy and LokiProxy. Every price is shown in BDT and USD, you pay from your IP DOKAN wallet, and your proxy is ready 3–5 minutes after payment.",
    faqTitle: "Frequently Asked Questions",
    faq: [
      { q: "How fast will I get my proxy?", a: "Your proxy is ready 3–5 minutes after payment. You will find the IP, port and login details in your IP DOKAN account." },
      { q: "Can I pay in Bangladeshi taka?", a: "Yes. Every price is shown in BDT and USD. Top up your wallet with ZiniPay or Binance Pay, then pay for any plan from your wallet balance." },
      { q: "Which proxy type should I buy?", a: "Choose static residential if you need a fixed IP that looks like a home connection, ISP if you want a fixed IP with faster ports at a lower price, and datacenter if you need many IPs at the lowest cost. If you already use 9Proxy, 711Proxy or a similar panel, buy a discount pack instead." },
      { q: "Are the IPs from Bangladesh?", a: "No. Our monthly plans use US, UK and some European IPs. They suit buyers in Bangladesh who need a foreign IP. If you need a Bangladeshi or BDIX IP, these plans are not the right fit." },
      { q: "What happens if my proxy stops working?", a: "Message us on Telegram or email admin@ipdokan.com with your order number and we will check it. Our [Return & Refund Policy](/refund-policy) explains when a replacement or refund applies." },
    ],
    content: `## Choose Your Proxy Type

| Proxy type | What you get | Price from |
| [ISP Proxy](/isp-proxy) | Static IPs registered to internet providers, on 1 Gbps (Transit) or 10 Gbps (Premium) ports, in US and UK cities. | {{price:isp}} / month |
| [Static Residential Proxy](/static-residential-proxy) | Fixed home IPs on carrier networks such as Verizon in the US and Virgin Media in the UK. | {{price:static-residential}} / month |
| [Private Datacenter Proxy](/private-proxy) | The lowest cost per IP. Dedicated datacenter IPs in the US, UK, Canada and Europe, with volume plans up to 1,000 IPs. | {{price:datacenter}} |
| [Discount Proxy Panels](/discount-proxy-panel) | Top up 9Proxy, 711Proxy, LokiProxy, NovProxy, CLIProxy, DataImpulse and Supproxy in taka, per IP or per GB. | {{price:discount}} |

## How to Buy a Proxy from Bangladesh

1. Create a free IP DOKAN account.
2. Top up your wallet with ZiniPay or Binance Pay.
3. Pick a proxy type, location and quantity, then pay from your wallet.
4. Your proxy details appear in your account 3–5 minutes after payment.

Prefer chat? Order through our Telegram bot, [@ipdokanbot](https://t.me/ipdokanbot).

## Why Buyers in Bangladesh Choose IP DOKAN

- Prices in BDT and USD – switch currency with one click.
- Pay from your wallet – no international card needed.
- Ready 3–5 minutes after payment.
- HTTP/HTTPS and SOCKS5 on every monthly plan.
- Unlimited traffic on monthly ISP, residential and datacenter plans.
- Help on Telegram ([@IpDokan](https://t.me/IpDokan)) and by email (admin@ipdokan.com).

## Networks Behind Our ISP and Residential IPs

Our ISP and static residential IPs run on networks such as Verizon, Frontier, Windstream, Spectrum, Cogent and Virgin Media. You can see the network for each location before you order. IP DOKAN is not affiliated with these companies.

## Check Your IP Address

See the IP address, location and network that websites see when you visit them. After you set up a proxy, run the check again to confirm it is working. [Check your IP](/#home)

{{faq}}

## Get Your Proxy in Minutes

Pick a plan, pay in taka and start using your proxy 3–5 minutes later.

{{cta}}`,
  },

  catalog: {
    label: "All products (Catalog)", path: "/catalog", schema: "CollectionPage + ItemList + BreadcrumbList",
    title: "All Proxy Plans – ISP, Residential & Datacenter | IP DOKAN",
    description: "See every IP DOKAN proxy plan in one place: ISP, static residential, datacenter and discount proxy panels, priced in BDT and USD.",
    h1: "All Proxy Plans",
    focusKeyword: "proxy price list bd",
    secondaryKeywords: "cheap proxy bangladesh, monthly proxy package bd, প্রক্সি দাম কত",
    intro: "Every IP DOKAN plan on one page: monthly ISP, static residential and private datacenter proxies with US, UK and European IPs, plus discount packs for proxy panels such as 9Proxy and 711Proxy. Prices are listed in BDT and USD. Filter by type or brand, then order in a few clicks.",
    faqTitle: "Questions About Plans and Prices",
    faq: [
      { q: "Are prices shown in taka?", a: "Yes. Use the currency switch to see every price in BDT or USD." },
      { q: "What is the difference between an IP plan and a GB plan?", a: "An IP plan gives you a set number of proxy IPs. A GB plan gives you an amount of traffic that you use across many rotating IPs until it runs out. Our monthly ISP, residential and datacenter plans are sold per IP with unlimited traffic." },
      { q: "How do I pay?", a: "Top up your IP DOKAN wallet with ZiniPay or Binance Pay, then pay for any plan from your wallet balance." },
      { q: "How quickly is my order delivered?", a: "Your proxy is ready 3–5 minutes after payment, and the details appear in your account." },
    ],
    content: `## Monthly Proxy Plans

Static IPs you keep for the whole month, with HTTP/HTTPS, SOCKS5 and unlimited traffic.

- [ISP Proxy (Transit, 1 Gbps)](/product/isp-proxy-transit-1gbps) – Static US ISP IPs at our lowest ISP price.
- [Premium ISP Proxy (10 Gbps)](/product/premium-isp-proxy) – Choose the carrier and city across about 25 US and UK locations.
- [Static Residential Proxy](/static-residential-proxy) – Fixed home IPs on Verizon and Virgin Media networks.
- [Private Datacenter Proxy](/private-proxy) – Dedicated datacenter IPs with volume pricing up to 1,000 IPs.

## Discount Proxy Panel Packs

Top up popular proxy panels in taka. Buy per IP or per GB for 9Proxy, 711Proxy, LokiProxy, NovProxy and CLIProxy, or get DataImpulse and Supproxy traffic through the Impulse API.

[9Proxy IP](/product/9proxy-ip) · [9Proxy GB](/product/9proxy-gb) · [711Proxy IP](/product/711proxy-ip) · [711Proxy GB](/product/711proxy-gb) · [LokiProxy IP](/product/lokiproxy-ip) · [LokiProxy GB](/product/lokiproxy-gb) · [NovProxy IP](/product/novproxy-ip) · [NovProxy GB](/product/novproxy-gb) · [CLIProxy IP](/product/cliproxy-ip) · [CLIProxy GB](/product/cliproxy-gb) · [DataImpulse Proxy (Impulse API)](/product/dataimpulse-proxy-api) · [Supproxy GB Top-Up](/product/supproxy-gb-topup)

## Not Sure Which Plan to Pick?

- Need a fixed IP that looks like a home connection? Choose [static residential](/static-residential-proxy).
- Need a fixed IP with fast ports at a lower price? Choose [ISP](/isp-proxy).
- Need many IPs at the lowest price per IP? Choose [private datacenter](/private-proxy).
- Already use 9Proxy, 711Proxy or a similar panel? Buy a [discount pack](/discount-proxy-panel).`,
  },

  "discount-proxy-panel": {
    label: "Discount Proxy Panel (category)", path: "/discount-proxy-panel", category: "Discount Proxy Panel",
    schema: "CollectionPage + ItemList + BreadcrumbList + FAQPage",
    title: "Discount Proxy Panels BD – 9Proxy, 711Proxy | IP DOKAN",
    description: "Top up 9Proxy, 711Proxy, LokiProxy, NovProxy, CLIProxy and DataImpulse in BDT from Bangladesh. Pick IP or GB plans at a discount.",
    h1: "Discount Proxy Panels – Top Up in BDT",
    focusKeyword: "discount proxy panel",
    secondaryKeywords: "9proxy price in bangladesh, 711 proxy price bd, bulk proxy bangladesh, proxy reseller bangladesh",
    intro: "Already use 9Proxy, 711Proxy, LokiProxy, NovProxy, CLIProxy, DataImpulse or Supproxy? Buy their IP or GB packs here, see the price in taka and pay from your IP DOKAN wallet, without an international card. Choose the brand, pick a pack size and order in a few clicks.",
    faqTitle: "Discount Panel FAQ",
    faq: [
      { q: "Do I need a USD card to buy these packs?", a: "No. You pay in taka from your IP DOKAN wallet, which you top up with ZiniPay or Binance Pay." },
      { q: "Which brand should I choose?", a: "Pick the brand you already use, so the IPs or GB go into a dashboard you know. If you are new to proxy panels, start with a small pack and compare." },
      { q: "Is a GB plan the same as a rotating proxy?", a: "Yes, in practice. GB traffic is used across the brand's rotating residential IPs, while an IP plan gives you a set number of addresses." },
      { q: "What if the pack does not work?", a: "Message us on Telegram with your order number and we will check it. Our [Return & Refund Policy](/refund-policy) explains what happens next." },
    ],
    content: `{{products}}

## Brands You Can Top Up

| Brand | IP plans | GB plans |
| 9Proxy | [10](/product/9proxy-ip) | [10](/product/9proxy-gb) |
| 711Proxy | [9](/product/711proxy-ip) | [6](/product/711proxy-gb) |
| LokiProxy | [7](/product/lokiproxy-ip) | [6](/product/lokiproxy-gb) |
| NovProxy | [4](/product/novproxy-ip) | [6](/product/novproxy-gb) |
| CLIProxy | [8](/product/cliproxy-ip) | [6](/product/cliproxy-gb) |
| DataImpulse | [4 plans via Impulse API](/product/dataimpulse-proxy-api) | – |
| Supproxy | – | [7 GB top-ups](/product/supproxy-gb-topup) |

## IP Plan or GB Plan: Which One Do You Need?

An IP plan gives you a set number of proxy IPs in your brand account. It suits work where each account or task needs its own address.

A GB plan gives you an amount of residential traffic that you use across the brand's rotating IP pool until it runs out. It suits scraping, price checks and other jobs that move through many IPs.

Not sure? Start with the smallest pack of each and see which one fits your work.

## How It Works

1. Choose the brand and pack size.
2. Pay from your IP DOKAN wallet in BDT or USD.
3. Open your order to see the delivery details for your pack.
4. Use the IPs or GB inside your brand dashboard.

Most orders are ready 3–5 minutes after payment.

## Why Top Up Through IP DOKAN

- Prices in taka, so you know the exact cost before you pay
- Pay from your wallet with ZiniPay or Binance Pay, no international card needed
- Small packs for testing, larger packs when you scale
- One account for all seven brands
- Help on Telegram ([@IpDokan](https://t.me/IpDokan)) if an order needs checking

## Before You Buy

9Proxy, 711Proxy, LokiProxy, NovProxy, CLIProxy, DataImpulse and Supproxy are trademarks of their respective owners. Each pack follows the brand's own usage rules, so check them before you order.`,
  },

  "isp-proxy": {
    label: "Monthly ISP Proxy (category)", path: "/isp-proxy", proxyTypes: ["isp", "premium-isp"], category: "Monthly ISP Proxy",
    schema: "CollectionPage + ItemList + BreadcrumbList + FAQPage",
    title: "Buy ISP Proxy in Bangladesh – Monthly Plans | IP DOKAN",
    description: "Static ISP proxies with dedicated IPs, HTTP/HTTPS and SOCKS5, and unlimited traffic. Pay monthly in BDT; ready 3–5 minutes after payment.",
    h1: "Monthly ISP Proxy – Static IPs, Pay in BDT",
    focusKeyword: "isp proxy bangladesh",
    secondaryKeywords: "buy isp proxy, isp proxy price in bangladesh, usa static ip bangladesh, premium isp proxy",
    intro: "An ISP proxy gives you a static IP address registered to an internet service provider but hosted on fast server hardware. You get the steady look of an ISP address with datacenter speed. IP DOKAN offers two monthly ISP plans with US and UK IPs, HTTP/HTTPS and SOCKS5, and unlimited traffic, priced in BDT and ready 3–5 minutes after payment.",
    faqTitle: "ISP Proxy FAQ",
    faq: [
      { q: "What is the difference between an ISP proxy and a static residential proxy?", a: "Both give you a fixed IP. An ISP proxy runs on server hardware, so it is faster and cheaper. A static residential proxy runs on a real home connection, so it looks most like an ordinary user." },
      { q: "Can I choose the city?", a: "Yes. Pick the city before you pay. Premium ISP also lets you choose the carrier." },
      { q: "Do you sell Bangladeshi ISP IPs?", a: "No. Our ISP plans use US and UK IPs only." },
      { q: "Which protocols work?", a: "Every ISP plan supports HTTP/HTTPS and SOCKS5, so it works in browsers, antidetect browsers and most automation tools." },
    ],
    content: `## Compare Our ISP Proxy Plans

| Plan | Port speed | Locations | Networks | Price from |
| [ISP Proxy (Transit)](/product/isp-proxy-transit-1gbps) | 1 Gbps | 6 US cities | Cogent, Frontier | {{price:isp}}/IP/month |
| [Premium ISP Proxy](/product/premium-isp-proxy) | 10 Gbps | About 25 US and UK locations | Verizon, Frontier, Windstream, Spectrum and others | {{price:premium-isp}}/IP/month |

Choose Transit for the lowest ISP price. Choose Premium if you need a specific carrier, a UK city or faster ports.

## What Every ISP Plan Includes

- A static IP that stays the same for your whole billing month
- Dedicated to you, not shared with other users
- HTTP/HTTPS and SOCKS5 support
- Unlimited traffic
- Monthly billing in BDT or USD
- Ready 3–5 minutes after payment

## Who Uses ISP Proxies?

- Freelancers who log in to client or marketplace accounts from one fixed US IP.
- Social media managers who keep each client account on its own IP.
- Agencies and sellers who check ads, prices or search results in a specific US or UK city.

## Available Locations

US cities include New York, Los Angeles, Ashburn, Dallas and Chicago. Premium ISP adds UK locations, including London, Birmingham and Manchester. You choose the city before you pay, and the live list shows which locations are in stock.

## How to Order an ISP Proxy

1. Choose Transit or Premium.
2. Pick a city and how many IPs you need.
3. Pay from your wallet in BDT or USD.
4. Copy your IP, port, username and password from your account and add them to your browser or tool.`,
  },

  "private-proxy": {
    label: "Private (Datacenter) Proxy (category)", path: "/private-proxy", proxyTypes: ["datacenter"], category: "Private Proxy",
    schema: "Product + AggregateOffer + BreadcrumbList + FAQPage",
    title: "Private Datacenter Proxy – Dedicated IPs in BDT | IP DOKAN",
    description: "Dedicated datacenter IPs with HTTP/HTTPS and SOCKS5 and unlimited traffic. Pay in BDT or USD and get your proxy 3–5 minutes after payment.",
    h1: "Private Datacenter Proxy – Dedicated IPs in BDT",
    focusKeyword: "private proxy bangladesh",
    secondaryKeywords: "datacenter proxy bangladesh, private proxy, dedicated proxy, bulk proxy bangladesh",
    intro: "A private datacenter proxy is a dedicated IP hosted in a data centre and used only by you. It is the lowest-cost way to get a fixed IP, and the best fit when you need many IPs at once. IP DOKAN's datacenter plans include HTTP/HTTPS and SOCKS5, unlimited traffic and 11 locations across the US, UK, Canada and Europe, priced in BDT.",
    faqTitle: "Private Proxy FAQ",
    faq: [
      { q: "Is a private proxy the same as a datacenter proxy?", a: "On IP DOKAN, yes. 'Private proxy' means a datacenter IP that only you use during your plan." },
      { q: "Is my IP shared with other users?", a: "No. Each plan gives you dedicated IPs for the plan period." },
      { q: "Do you have Bangladeshi datacenter IPs?", a: "No. Our datacenter IPs are in the US, UK, Canada and Europe." },
      { q: "Can I use SOCKS5?", a: "Yes. Every datacenter plan supports both HTTP/HTTPS and SOCKS5." },
    ],
    content: `## Plans and Volume Pricing

{{plans:datacenter}}

The more IPs you order, the lower the price per IP.

## Datacenter Proxy Locations

Choose from 11 locations, including the United States, United Kingdom, Canada, Belgium, Germany and the Netherlands. The live list shows which locations are in stock.

## When to Choose Datacenter Over ISP or Residential

Choose datacenter when price per IP and speed matter more than looking like a home user: bulk tasks, collecting data from public pages, SEO and price monitoring, or testing. If a site is strict about server IPs, an [ISP](/isp-proxy) or [static residential proxy](/static-residential-proxy) is the safer choice.

## What Every Plan Includes

- Dedicated IPs for your plan period
- HTTP/HTTPS and SOCKS5
- Unlimited traffic
- Monthly billing in BDT or USD
- Ready 3–5 minutes after payment

## Buying 100 or More IPs?

Volume plans on this page go up to 1,000 IPs, and the price per IP drops as the quantity grows. For a larger order or a reseller setup, message us on Telegram ([@IpDokan](https://t.me/IpDokan)).`,
  },

  "static-residential-proxy": {
    label: "Residential Static Proxy (category)", path: "/static-residential-proxy", proxyTypes: ["static-residential"], category: "Residential Static Proxy",
    schema: "Product + AggregateOffer + BreadcrumbList + FAQPage",
    title: "Static Residential Proxy – Real Home IPs | IP DOKAN",
    description: "Static residential proxies on real home IPs that stay fixed. HTTP/HTTPS and SOCKS5, unlimited traffic, priced in BDT and USD.",
    h1: "Static Residential Proxy – Fixed Home IPs",
    focusKeyword: "static residential proxy bangladesh",
    secondaryKeywords: "buy static residential proxy, residential proxy bd price, uk proxy bangladesh, usa static ip",
    intro: "A static residential proxy gives you an IP address that belongs to a home internet provider and stays the same for your whole plan. Websites see an ordinary home connection, not a server. IP DOKAN's static residential IPs run on carrier networks such as Verizon in the US and Virgin Media in the UK, across 8 locations, with HTTP/HTTPS, SOCKS5 and unlimited traffic, priced in BDT.",
    faqTitle: "Static Residential Proxy FAQ",
    faq: [
      { q: "Is a static residential proxy better than an ISP proxy?", a: "It looks more like a normal home user, but it costs more and is usually slower. If speed and price matter more, choose an [ISP proxy](/isp-proxy)." },
      { q: "Will my IP change during the month?", a: "No. A static residential IP stays the same for your whole plan period." },
      { q: "Which protocols are supported?", a: "HTTP/HTTPS and SOCKS5." },
      { q: "Is traffic limited?", a: "No. Static residential plans come with unlimited traffic." },
    ],
    content: `## Static Residential Plans

{{plans:static-residential}}

All plans are billed monthly in BDT or USD.

## Locations and Networks

Our static residential IPs come from Verizon in the United States and Virgin Media in the United Kingdom, across 8 locations. Each location shows its network before you order, so you know exactly which provider your IP belongs to.

## Static vs Rotating Residential Proxies

A static residential proxy keeps one IP for the whole month, which suits logging in to the same account every day. A rotating residential proxy changes IP per request or session and is sold by the GB, which suits scraping and large data jobs. Need rotating traffic? See the GB packs on our [discount proxy panel page](/discount-proxy-panel).

## Who Static Residential Proxies Are For

- Freelancers and remote workers who need one stable, home-like IP for a work account.
- Account managers who give each account its own fixed residential IP.
- Anyone whose platform rejects datacenter or server IPs.

## How to Order

1. Pick a location and the number of IPs.
2. Pay from your wallet in BDT or USD.
3. Your IP, port and login details appear in your account within 3–5 minutes.
4. Add them to your browser or tool and check your IP.`,
  },

  proxies: {
    label: "Proxies hub (/proxies)", path: "/proxies", schema: "WebPage + BreadcrumbList + FAQPage",
    title: "Proxy Types – ISP vs Residential vs Datacenter | IP DOKAN",
    description: "Not sure which proxy to buy? Compare ISP, static residential and datacenter proxies by speed, IP type and use, then pick a plan in BDT.",
    h1: "Choose Your Proxy Type",
    focusKeyword: "isp vs residential proxy",
    secondaryKeywords: "datacenter vs residential proxy, which proxy to buy, socks5 proxy, buy proxy",
    intro: "Not sure which proxy to buy? ISP, static residential and datacenter proxies all give you a fixed IP, but they differ in where the IP comes from, how fast it is and what it costs. Compare them below, then pick the plan that fits your work.",
    faqTitle: "Proxy Types FAQ",
    faq: [
      { q: "Do all plans support SOCKS5?", a: "Yes. All monthly ISP, static residential and datacenter plans support HTTP/HTTPS and SOCKS5. Panel packs follow each brand's own settings." },
      { q: "Can I buy more than one type?", a: "Yes. Many buyers use ISP or residential IPs for accounts and datacenter IPs for bulk work. Each plan is ordered separately from the same wallet." },
      { q: "Are any of these Bangladeshi IPs?", a: "No. Our own plans use US, UK and European IPs." },
    ],
    content: `## ISP vs Static Residential vs Datacenter: Quick Comparison

| Type | Where the IP comes from | Speed | Best for | Price from |
| [ISP](/isp-proxy) | ISP-registered IP on server hardware | 1–10 Gbps ports | Stable accounts at a fair price | {{price:isp}} |
| [Static residential](/static-residential-proxy) | Real home connection (Verizon, Virgin Media) | Home-line speed | The most 'normal user' look | {{price:static-residential}} |
| [Datacenter](/private-proxy) | Data centre IP | Fast | Many IPs at the lowest cost | {{price:datacenter}} |
| [GB packs (panels)](/discount-proxy-panel) | Rotating residential pool | Varies by brand | Scraping and rotating tasks | {{price:discount}} |

## ISP Proxy

Fixed US or UK IPs registered to internet providers but hosted in data centres. A good balance of trust, speed and price, with 1 Gbps (Transit) or 10 Gbps (Premium) ports. [See ISP plans](/isp-proxy)

## Static Residential Proxy

Fixed IPs on real home connections from Verizon and Virgin Media. The best choice when a platform is strict about server IPs. [See static residential plans](/static-residential-proxy)

## Private Datacenter Proxy

Dedicated data centre IPs in the US, UK, Canada and Europe with the lowest price per IP. Best for bulk and speed-focused work. [See datacenter plans](/private-proxy)

## Proxy Panel Packs (Per IP or Per GB)

Already use 9Proxy, 711Proxy, LokiProxy, NovProxy or CLIProxy? Top up your account in taka instead of paying in dollars. [See panel packs](/discount-proxy-panel)

## Which Proxy Should I Buy?

- One account that must look like a home user → [static residential](/static-residential-proxy)
- Several accounts on fixed IPs at a fair price → [ISP](/isp-proxy)
- Many IPs at the lowest cost → [datacenter](/private-proxy)
- Rotating IPs for scraping → [GB packs](/discount-proxy-panel)`,
  },

  vps: {
    label: "VPS (category)", path: "/vps", category: "VPS", schema: "CollectionPage (once products are added)",
    title: "Buy VPS in Bangladesh – Pay in BDT | IP DOKAN",
    description: "", h1: "VPS Hosting", focusKeyword: "vps price in bangladesh", secondaryKeywords: "cheap vps bd",
    intro: "", faqTitle: "", faq: [], content: "{{products}}",
  },

  "dedicated-servers": {
    label: "Dedicated Servers (category)", path: "/dedicated-servers", category: "Dedicated Servers", schema: "CollectionPage (once products are added)",
    title: "Dedicated Servers in Bangladesh – Pay in BDT | IP DOKAN",
    description: "", h1: "Dedicated Servers", focusKeyword: "dedicated server bangladesh", secondaryKeywords: "",
    intro: "", faqTitle: "", faq: [], content: "{{products}}",
  },

  blog: {
    label: "Blog", path: "/blog", schema: "Blog + BreadcrumbList",
    title: "Proxy Guides & Setup Tips | IP DOKAN Blog",
    description: "Step-by-step proxy guides for Bangladesh: choosing a proxy type, setting it up in your browser or tools, and checking that it works.",
    h1: "Proxy Guides & Tips",
    focusKeyword: "proxy setup guide",
    secondaryKeywords: "proxy kivabe use korbo, প্রক্সি কিভাবে ব্যবহার করবো",
    intro: "Step-by-step guides for buyers in Bangladesh: how to choose a proxy, pay in taka, set it up in your browser or tools, and check that it works.",
    faqTitle: "", faq: [], content: "",
  },

  about: {
    label: "About Us", path: "/about", schema: "AboutPage + Organization",
    title: "About Us – Who We Are & How Orders Work | IP DOKAN",
    description: "Learn who runs IP DOKAN, where we are based, how proxy orders are delivered within 3–5 minutes, and how to reach our support team.",
    h1: "About IP DOKAN",
    focusKeyword: "ipdokan",
    secondaryKeywords: "IP Dokan, IPDokan, ip dokan review",
    intro: "IP DOKAN is an online proxy store for buyers in Bangladesh. We sell monthly ISP, static residential and datacenter proxies with US, UK and European IPs, and discount packs for popular proxy panels, all priced in BDT and USD.",
    faqTitle: "", faq: [],
    content: `## Who We Are

IP DOKAN is run by [OWNER: business or owner name], based in [OWNER: city], Bangladesh, and has been selling proxies since [OWNER: year].

## What We Sell

- Monthly ISP proxies – [Transit (1 Gbps)](/product/isp-proxy-transit-1gbps) and [Premium (10 Gbps)](/product/premium-isp-proxy)
- [Static residential proxies](/static-residential-proxy) on Verizon and Virgin Media networks
- [Private datacenter proxies](/private-proxy) with volume pricing
- [Discount packs](/discount-proxy-panel) for 9Proxy, 711Proxy, LokiProxy, NovProxy, CLIProxy, DataImpulse and Supproxy

## How Orders Work

Create an account, top up your wallet in taka, choose a plan and pay. Your proxy is ready 3–5 minutes after payment. You can also order through our Telegram bot, [@ipdokanbot](https://t.me/ipdokanbot).

## How You Can Pay

Top up your wallet with ZiniPay or Binance Pay. Every price is shown in both BDT and USD.

## Talk to Us

Telegram: [@IpDokan](https://t.me/IpDokan) · Email: [admin@ipdokan.com](mailto:admin@ipdokan.com)`,
  },

  contact: {
    label: "Contact / Support", path: "/contact", schema: "ContactPage + Organization contactPoint",
    title: "Contact & Support | IP DOKAN",
    description: "Need help with a proxy order or wallet top-up? Contact IP DOKAN support on Telegram or our other channels and see our support hours.",
    h1: "Contact IP DOKAN Support",
    focusKeyword: "ip dokan contact",
    secondaryKeywords: "IP Dokan support, IP Dokan Telegram",
    intro: "Need help with an order, a wallet top-up or a proxy that is not working? Reach us on Telegram or by email.",
    faqTitle: "", faq: [],
    content: `## Ways to Reach Us

- Telegram: [@IpDokan](https://t.me/IpDokan) (t.me/IpDokan)
- Order bot: [@ipdokanbot](https://t.me/ipdokanbot)
- Email: [admin@ipdokan.com](mailto:admin@ipdokan.com)

## What to Send for Faster Help

- Your account email
- Order number
- Product name and location
- A screenshot of the error, if any

## Before You Contact Us

Many answers are in our [FAQ](/#faq) and our [Return & Refund Policy](/refund-policy).`,
  },

  "refund-policy": {
    label: "Return & Refund Policy", path: "/refund-policy", schema: "WebPage",
    title: "Return & Refund Policy | IP DOKAN",
    description: "Read IP DOKAN's return and refund policy for proxy orders: when refunds apply, how to request one and how long it takes.",
    h1: "Return & Refund Policy",
    focusKeyword: "", secondaryKeywords: "",
    intro: "This policy explains when you can get a replacement or refund for an IP DOKAN order and how to ask for one. Proxies are digital products that are delivered within minutes, so most problems are solved with a replacement.",
    faqTitle: "", faq: [],
    content: `## Replacement of Non-Working IPs

If a proxy you bought does not work, message us within [OWNER: number] hours of delivery with your order number. We will test it and replace any non-working IP with one in the same location where stock allows.

## When a Refund Applies

We refund to your IP DOKAN wallet when we cannot deliver your order or cannot replace a non-working IP.

[OWNER: refunds to bKash/ZiniPay or wallet only?]

## When a Refund Does Not Apply

- The proxy worked when delivered and was later blocked by a website because of how it was used
- You changed your mind after the proxy was delivered
- The plan period has ended

## Discount Panel Packs

Packs for 9Proxy, 711Proxy and other brands follow the brand's own rules once they are added to your brand account. If a pack is not delivered, we will redeliver it or refund it to your wallet.

## How to Ask for Help

Send your account email, order number and a short description of the problem to [@IpDokan](https://t.me/IpDokan) on Telegram or [admin@ipdokan.com](mailto:admin@ipdokan.com).

We reply within [OWNER: time].`,
  },

  "privacy-policy": {
    label: "Privacy Policy", path: "/privacy-policy", schema: "WebPage",
    title: "Privacy Policy | IP DOKAN",
    description: "How IP DOKAN collects, uses and protects your account, order and payment information, and how to contact us about your data.",
    h1: "Privacy Policy",
    focusKeyword: "", secondaryKeywords: "",
    intro: "This policy explains what information IP DOKAN collects when you use ipdokan.com, why we collect it and how we protect it.",
    faqTitle: "", faq: [],
    content: `## Information We Collect

- Account details: your name and email address
- Order details: products bought, wallet top-ups and order history
- Payment confirmations from our payment providers (we do not store card numbers)
- Messages you send us on Telegram or by email
- Basic usage data such as IP address, browser and pages visited

## How We Use Your Information

We use your information to create your account, deliver your orders, process payments, answer support requests, prevent fraud and improve the website. We do not sell your personal information.

## Payments

Wallet top-ups are processed by ZiniPay and Binance Pay. Their own privacy policies apply to the payment details you give them.

## Cookies and Analytics

We use cookies to keep you signed in and Google Tag Manager to measure how the website is used.

## How Long We Keep Data

We keep account and order records for as long as your account is active and as needed for accounting.

[OWNER: period]

## Your Choices

You can ask us to correct or delete your account information by emailing [admin@ipdokan.com](mailto:admin@ipdokan.com).

## Contact

Questions about this policy: [admin@ipdokan.com](mailto:admin@ipdokan.com)`,
  },

  terms: {
    label: "Terms and Conditions", path: "/terms", schema: "WebPage",
    title: "Terms and Conditions | IP DOKAN",
    description: "The terms that apply when you buy proxy plans from IP DOKAN, including account use, payments, delivery and acceptable use.",
    h1: "Terms and Conditions",
    focusKeyword: "", secondaryKeywords: "",
    intro: "These terms apply when you create an account or buy anything on ipdokan.com. By placing an order you agree to them.",
    faqTitle: "", faq: [],
    content: `## Your Account

You are responsible for keeping your login details safe and for all orders placed from your account. Give us a working email address so we can reach you about your orders.

## Orders, Payments and Delivery

Prices are shown in BDT and USD. You pay from your IP DOKAN wallet, which you top up with ZiniPay or Binance Pay. Proxies are normally ready 3–5 minutes after payment and the details appear in your account.

## Acceptable Use

You must not use IP DOKAN proxies for anything illegal, for fraud, spam, hacking, attacks on other networks, or to break the terms of the websites you visit. We may suspend a proxy without refund if it is used this way.

## Third-Party Packs

Packs for 9Proxy, 711Proxy, LokiProxy, NovProxy, CLIProxy, DataImpulse and Supproxy are also subject to each brand's own terms.

## Refunds

Refunds and replacements follow our [Return & Refund Policy](/refund-policy).

## Changes to These Terms

We may update these terms. The date at the top of this page shows the latest version.

## Contact

[admin@ipdokan.com](mailto:admin@ipdokan.com) · Telegram [@IpDokan](https://t.me/IpDokan)`,
  },
};

// Pages listed in the sitemap and in Admin → SEO, in this order.
export const SEO_PAGE_KEYS = Object.keys(SEO_PAGES);

const ISP_TRANSIT = { slug: "isp-proxy-transit-1gbps", name: "ISP Proxy (Transit, 1 Gbps)" };
const ISP_PREMIUM = { slug: "premium-isp-proxy", name: "Premium ISP Proxy (10 Gbps)" };

// Product pages. `match` finds the product in the database (by supplier type or by name) when
// slugs are assigned with `npm run backend:seed-seo`; `name`/`brand` are the corrected names from the sheet.
export const SEO_PRODUCTS = {
  "9proxy-ip": { match: { name: /^9\s*proxy\s*ip\b/i }, ...panelProduct({
    name: "9Proxy IP", brand: "9Proxy", kind: "IP", count: 10, sibling: { slug: "9proxy-gb", name: "9Proxy GB" },
    title: "9Proxy IP Plans – Buy in BDT | IP DOKAN",
    description: "Buy 9Proxy IP packages from Bangladesh and pay in BDT or USD from your wallet. Choose from 10 IP plans, no international card needed.",
    focusKeyword: "9proxy price in bangladesh", secondaryKeywords: "9proxy BD, buy 9proxy, 9proxy bkash",
    intro: "9Proxy IP packages give you a set number of proxy IPs to use in your 9Proxy account. Choose from 10 package sizes, see the price in taka and pay from your IP DOKAN wallet, with no international card needed.",
    about: [
      "9Proxy is a residential proxy panel whose packages are sold in dollars on the brand's own site. Here you can buy the same type of package in taka, from a store that takes local payment, and keep using the 9Proxy dashboard you know.",
      "Choose 9Proxy IP when each account or task needs its own address, for example managing several social or marketplace accounts. If your work rotates through many IPs, [9Proxy GB](/product/9proxy-gb) is usually the better fit.",
    ],
    faq: [
      { q: "What is the difference between 9Proxy IP and 9Proxy GB?", a: "9Proxy IP gives you a fixed number of IPs. 9Proxy GB gives you an amount of traffic to use across 9Proxy's rotating pool. Pick IP for account work and GB for scraping or rotating tasks." },
      { q: "Do I need a dollar card?", a: "No. You top up your IP DOKAN wallet in taka and pay for the package from your balance." },
      { q: "What if the package does not work?", a: PANEL_FAQ_HELP },
    ],
  }) },
  "9proxy-gb": { match: { name: /^9\s*proxy\s*gb\b/i }, ...panelProduct({
    name: "9Proxy GB", brand: "9Proxy", kind: "GB", count: 10, sibling: { slug: "9proxy-ip", name: "9Proxy IP" },
    title: "9Proxy GB (Traffic) Plans – Buy in BDT | IP DOKAN",
    description: "Buy 9Proxy GB traffic packages from Bangladesh and pay in BDT or USD. Choose from 10 GB sizes and top up without an international card.",
    focusKeyword: "9proxy GB price", secondaryKeywords: "9proxy GB BD, 9proxy price in bangladesh",
    intro: "9Proxy GB packages are traffic plans: you buy an amount of data and use it through 9Proxy's residential network until it runs out. Pick from 10 GB sizes, priced in taka, and pay from your IP DOKAN wallet.",
    about: [
      "With a GB plan you are not limited to a set number of addresses. Each request or session can use a different residential IP from 9Proxy's pool, and you only pay for the data you use. This makes GB packs popular for data collection and checking prices or search results across many locations.",
      "Choose 9Proxy GB for scraping, monitoring and other jobs that move through many IPs. If you need the same IP every day for an account, choose [9Proxy IP](/product/9proxy-ip) instead.",
    ],
    faq: [
      { q: "Is GB or IP better for me?", a: "If you run many short requests across rotating IPs, GB is the better fit. If you need the same IP for an account, buy [9Proxy IP](/product/9proxy-ip)." },
      { q: "Can I buy a small pack first?", a: "Yes. Start with the smallest GB size in the plan table and top up again when you need more." },
      { q: "How do I pay in taka?", a: "Top up your IP DOKAN wallet with ZiniPay or Binance Pay, then pay for the GB pack from your balance." },
    ],
  }) },
  "711proxy-ip": { match: { name: /^711\s*proxy\s*ip\b/i }, ...panelProduct({
    name: "711Proxy IP", brand: "711Proxy", kind: "IP", count: 9, sibling: { slug: "711proxy-gb", name: "711Proxy GB" },
    title: "711Proxy IP Plans – Buy in BDT | IP DOKAN",
    description: "Buy 711Proxy IP plans from Bangladesh with BDT or USD payment. Compare 9 packages and order online at IP DOKAN, no dollar card needed.",
    focusKeyword: "711 proxy price bd", secondaryKeywords: "711proxy BD, 711proxy",
    intro: "Buy 711Proxy IP plans from Bangladesh and pay in taka. Nine package sizes let you start small or buy in bulk, and you pay from your IP DOKAN wallet without a dollar card.",
    about: [
      "711Proxy sells residential proxy IPs through its own dashboard, priced in US dollars. IP DOKAN lets you buy 711Proxy IP packages with a price shown in BDT, so you know the exact cost up front and can pay with a local top-up.",
      "711Proxy IP suits buyers who need a set number of addresses for accounts or tools. For rotating traffic across many IPs, choose [711Proxy GB](/product/711proxy-gb).",
    ],
    faq: [
      { q: "Can I switch from IP to GB later?", a: "Yes. Buy a [711Proxy GB](/product/711proxy-gb) pack whenever you need traffic instead of fixed IPs." },
      { q: "Can I order more than one package?", a: "Yes. Choose the quantity you need before you pay." },
      { q: "What if the IPs do not work?", a: "Message us on Telegram with your order number. Our [Return & Refund Policy](/refund-policy) explains what happens next." },
    ],
  }) },
  "711proxy-gb": { match: { name: /^711\s*proxy\s*gb\b/i }, ...panelProduct({
    name: "711Proxy GB", brand: "711Proxy", kind: "GB", count: 6, sibling: { slug: "711proxy-ip", name: "711Proxy IP" },
    title: "711Proxy GB (Traffic) Plans – Buy in BDT | IP DOKAN",
    description: "Buy 711Proxy GB traffic packages from Bangladesh with BDT or USD payment. Compare 6 GB plans and top up online at IP DOKAN.",
    focusKeyword: "711proxy GB price", secondaryKeywords: "711 proxy price bd",
    intro: "711Proxy GB plans give you residential traffic that you use across 711Proxy's IP pool. Choose from 6 traffic sizes, priced in taka, and top up without a dollar card.",
    about: [
      "A GB plan is pay-for-what-you-use proxy access. The traffic is shared across 711Proxy's rotating residential IPs, so you can spread requests over many addresses instead of relying on one. When the GB runs out, simply buy another pack.",
      "711Proxy GB is a good match for scraping, ad checks and price monitoring. For one fixed address per account, use [711Proxy IP](/product/711proxy-ip).",
    ],
    faq: [
      { q: "Who should buy 711Proxy GB?", a: "Anyone running data collection, price checks or other jobs that need many rotating IPs rather than one fixed address." },
      { q: "Can I top up again later?", a: "Yes. Order another GB pack whenever you run low." },
      { q: "How do I pay?", a: "Top up your IP DOKAN wallet in taka and pay from your balance." },
    ],
  }) },
  "lokiproxy-ip": { match: { name: /^loki\s*proxy\s*ip\b/i }, ...panelProduct({
    name: "LokiProxy IP", brand: "LokiProxy", kind: "IP", count: 7, sibling: { slug: "lokiproxy-gb", name: "LokiProxy GB" },
    title: "LokiProxy IP Plans – Buy in BDT | IP DOKAN",
    description: "Buy LokiProxy IP plans in Bangladesh and pay in BDT or USD. Pick from 7 packages with multiple IP locations at IP DOKAN.",
    focusKeyword: "lokiproxy BD", secondaryKeywords: "lokiproxy price, lokiproxy",
    intro: "LokiProxy IP plans come in 7 package sizes with IPs in several countries. Buy them from Bangladesh, see the price in taka and pay from your IP DOKAN wallet.",
    about: [
      "LokiProxy offers proxy IPs in multiple locations through its own panel. Buying here means a taka price, a local wallet top-up and one IP DOKAN account for LokiProxy and the other panel brands you use.",
      "Choose LokiProxy IP when you need a set number of addresses in a particular country. If you would rather pay by traffic, see [LokiProxy GB](/product/lokiproxy-gb).",
    ],
    faq: [
      { q: "Is LokiProxy IP the same as LokiProxy GB?", a: "No. IP plans give a set number of IPs; GB plans give traffic across a rotating pool." },
      { q: "Can I choose the country?", a: "LokiProxy IP packages include IPs in multiple locations. You select the location in your LokiProxy dashboard." },
      { q: "Where do I get help?", a: "Message @IpDokan on Telegram or email admin@ipdokan.com." },
    ],
  }) },
  "lokiproxy-gb": { match: { name: /^loki\s*proxy\s*gb\b/i }, ...panelProduct({
    name: "LokiProxy GB", brand: "LokiProxy", kind: "GB", count: 6, sibling: { slug: "lokiproxy-ip", name: "LokiProxy IP" },
    title: "LokiProxy GB (Traffic) Plans – Buy in BDT | IP DOKAN",
    description: "Buy LokiProxy GB traffic packages from Bangladesh and pay in BDT or USD. Pick from 6 GB plans and top up without an international card.",
    focusKeyword: "lokiproxy GB price", secondaryKeywords: "lokiproxy BD",
    intro: "LokiProxy GB is pay-per-traffic residential proxy access. Choose one of 6 GB sizes, pay in taka and use the traffic through LokiProxy's rotating IP pool.",
    about: [
      "Instead of paying for a set number of IPs, you pay for the data you use. Your requests can rotate across LokiProxy's residential addresses, which helps when you need to reach the same site many times without relying on one IP.",
      "LokiProxy GB fits scraping, monitoring and testing. For one stable address per account, choose [LokiProxy IP](/product/lokiproxy-ip).",
    ],
    faq: [
      { q: "When should I choose LokiProxy GB over IP?", a: "When your work rotates through many IPs, such as data collection or monitoring, and you do not need one fixed address." },
      { q: "Can I buy a small test pack?", a: "Yes. Start with the smallest GB size in the plan table." },
      { q: "How do I pay?", a: "Top up your IP DOKAN wallet with ZiniPay or Binance Pay and pay from your balance." },
    ],
  }) },
  "novproxy-ip": { match: { name: /^nov\s*proxy\s*ip\b/i }, ...panelProduct({
    name: "NovProxy IP", brand: "NovProxy", kind: "IP", count: 4, sibling: { slug: "novproxy-gb", name: "NovProxy GB" },
    title: "NovProxy IP Plans – Buy in BDT | IP DOKAN",
    description: "Buy NovProxy IP plans from Bangladesh with BDT or USD payment. Compare 4 packages and order online in a few clicks at IP DOKAN.",
    focusKeyword: "novproxy BD", secondaryKeywords: "novproxy price",
    intro: "NovProxy IP gives you a set number of NovProxy proxy IPs. Pick one of 4 packages, see the price in taka and pay from your IP DOKAN wallet.",
    about: [
      "NovProxy sells proxy IPs through its own panel, priced in dollars. With IP DOKAN you can buy NovProxy IP packages in taka and pay with a local wallet top-up, with the same account you use for our other proxy brands.",
      "NovProxy IP suits buyers who want a fixed number of addresses for accounts or tools. For rotating traffic, see [NovProxy GB](/product/novproxy-gb).",
    ],
    faq: [
      { q: "Can I order more than one package?", a: "Yes. Choose the quantity you need before paying." },
      { q: "Is NovProxy IP the same as NovProxy GB?", a: "No. IP gives you a set number of addresses; GB gives you traffic across a rotating pool." },
      { q: "Where do I get help?", a: "Message @IpDokan on Telegram or email admin@ipdokan.com." },
    ],
  }) },
  "novproxy-gb": { match: { name: /^nov\s*proxy\s*gb\b/i }, ...panelProduct({
    name: "NovProxy GB", brand: "NovProxy", kind: "GB", count: 6, sibling: { slug: "novproxy-ip", name: "NovProxy IP" },
    title: "NovProxy GB (Traffic) Plans – Buy in BDT | IP DOKAN",
    description: "Buy NovProxy GB traffic packages from Bangladesh and pay in BDT or USD. Compare 6 GB plans and order online at IP DOKAN.",
    focusKeyword: "novproxy GB price", secondaryKeywords: "novproxy BD",
    intro: "NovProxy GB packs give you residential traffic to use across NovProxy's rotating IPs. Choose from 6 sizes, priced in taka, and top up from your IP DOKAN wallet.",
    about: [
      "Each GB pack is an amount of traffic you can spread across many residential addresses. You pay for the data you use, not for a set number of IPs, which keeps costs simple for rotating work.",
      "Choose NovProxy GB for scraping and other rotating tasks. For a fixed address per account, see [NovProxy IP](/product/novproxy-ip).",
    ],
    faq: [
      { q: "Is NovProxy GB good for scraping?", a: "Yes. GB traffic suits scraping and other rotating tasks because requests can use different IPs." },
      { q: "Can I top up again later?", a: "Yes. Buy another GB pack whenever you run low." },
      { q: "How do I pay?", a: "Top up your IP DOKAN wallet and pay from your balance." },
    ],
  }) },
  "cliproxy-ip": { match: { name: /^cli\s*proxy\s*ip\b/i }, ...panelProduct({
    name: "CLIProxy IP", brand: "CLIProxy", kind: "IP", count: 8, sibling: { slug: "cliproxy-gb", name: "CLIProxy GB" },
    title: "CLIProxy IP Plans – Buy in BDT | IP DOKAN",
    description: "Buy CLIProxy IP plans from Bangladesh and pay in BDT or USD. Choose from 8 packages with multiple IP locations at IP DOKAN.",
    focusKeyword: "cliproxy BD", secondaryKeywords: "cliproxy price, cliproxy",
    intro: "CLIProxy IP plans come in 8 package sizes with IPs in multiple locations. Order from Bangladesh, pay in taka from your wallet, and manage the IPs in your CLIProxy dashboard.",
    about: [
      "CLIProxy sells proxy IPs across several countries through its own panel. Buying from IP DOKAN gives you a taka price and a local wallet top-up, plus one account for CLIProxy and our other panel brands.",
      "Choose CLIProxy IP for a set number of addresses for accounts or tools. If you prefer to pay by traffic, see [CLIProxy GB](/product/cliproxy-gb).",
    ],
    faq: [
      { q: "IP or GB – which CLIProxy plan should I buy?", a: "Choose IP for a fixed number of addresses and GB for rotating traffic." },
      { q: "Can I order a larger package later?", a: "Yes. Buy a bigger package whenever you need more IPs." },
      { q: "What if the IPs do not work?", a: PANEL_FAQ_HELP },
    ],
  }) },
  "cliproxy-gb": { match: { name: /^cli\s*proxy\s*gb\b/i }, ...panelProduct({
    name: "CLIProxy GB", brand: "CLIProxy", kind: "GB", count: 6, sibling: { slug: "cliproxy-ip", name: "CLIProxy IP" },
    title: "CLIProxy GB (Traffic) Plans – Buy in BDT | IP DOKAN",
    description: "Buy CLIProxy GB traffic packages from Bangladesh with BDT or USD payment. Choose from 6 GB plans and top up online at IP DOKAN.",
    focusKeyword: "cliproxy GB price", secondaryKeywords: "cliproxy BD",
    intro: "CLIProxy GB plans are residential traffic packs. Choose one of 6 sizes, pay in taka and use the traffic through CLIProxy's rotating pool.",
    about: [
      "A GB pack lets you spread requests across many residential IPs and pay only for the data you use. It is a simple way to run rotating jobs without buying and managing a long list of fixed addresses.",
      "CLIProxy GB suits data collection and price monitoring on public pages. For one stable address per account, see [CLIProxy IP](/product/cliproxy-ip).",
    ],
    faq: [
      { q: "What can I use CLIProxy GB for?", a: "Tasks that need many rotating IPs, such as data collection and price monitoring on public pages." },
      { q: "Can I top up again later?", a: "Yes. Buy another GB pack whenever you run low." },
      { q: "How do I pay?", a: "Top up your IP DOKAN wallet with ZiniPay or Binance Pay and pay from your balance." },
    ],
  }) },
  "dataimpulse-proxy-api": {
    match: { name: /impuls/i, notName: /supproxy/i },
    name: "DataImpulse Proxy (Impulse API)", brand: "DataImpulse", h1: "DataImpulse Proxy (Impulse API)",
    title: "DataImpulse Proxy (Impulse API) – Buy in BDT | IP DOKAN",
    description: "Buy DataImpulse proxy access through the Impulse API redeem portal. Choose from 4 plans and pay in BDT or USD at IP DOKAN.",
    focusKeyword: "dataimpulse proxy price", secondaryKeywords: "dataimpulse BD, dataimpulse redeem",
    intro: "Get DataImpulse proxy traffic through the Impulse API redeem portal. Choose one of 4 plans, pay in taka from your IP DOKAN wallet, then redeem your plan in a few steps.",
    faqTitle: "DataImpulse Proxy (Impulse API) FAQ",
    faq: [
      { q: "How do I redeem my plan?", a: "Open your order, copy the redeem details and enter them on the Impulse API portal." },
      { q: "Can I buy more than one plan?", a: "Yes. Order another plan whenever you need more traffic." },
      { q: "What if redeeming does not work?", a: "Send your order number and a screenshot to @IpDokan on Telegram." },
    ],
    content: `## DataImpulse Proxy (Impulse API) Plans and Prices

{{plans}}

## About DataImpulse Proxy (Impulse API)

DataImpulse is a residential proxy provider that sells traffic in dollars. Through IP DOKAN you buy a DataImpulse plan in taka and redeem it on the Impulse API portal, so you can start using the traffic without an international card.

DataImpulse plans suit developers and data teams who need residential traffic for scraping or monitoring, and who want to pay locally.

## What You Get with DataImpulse Proxy (Impulse API)

- 4 plan sizes
- Redeemed through the Impulse API portal
- Prices in BDT and USD
- Pay from your wallet with ZiniPay or Binance Pay
- Related: [Supproxy GB Top-Up](/product/supproxy-gb-topup)

## How to Order and Use It

1. Choose a plan and pay from your IP DOKAN wallet.
2. Open your order to find your redeem details.
3. Go to the Impulse API redeem portal and enter them.
4. Your DataImpulse traffic is added and ready to use.

{{faq}}

## You May Also Need

[Supproxy GB Top-Up](/product/supproxy-gb-topup) · [All discount panel packs](/discount-proxy-panel) · [Compare proxy types](/proxies)`,
  },
  "supproxy-gb-topup": {
    match: { name: /supproxy/i },
    name: "Supproxy GB Top-Up", brand: "Supproxy", h1: "Supproxy GB Top-Up",
    title: "Supproxy GB Top-Up (DataImpulse API) | IP DOKAN",
    description: "Top up your Supproxy account with GB traffic from Bangladesh and pay in BDT or USD. Choose from 7 top-up packages at IP DOKAN.",
    focusKeyword: "supproxy top up", secondaryKeywords: "supproxy BD",
    intro: "Top up your Supproxy account with GB traffic from Bangladesh. Choose one of 7 top-up sizes, pay in taka and get the traffic added through the DataImpulse API.",
    faqTitle: "Supproxy GB Top-Up FAQ",
    faq: [
      { q: "How long does a top-up take?", a: "Most orders are ready 3–5 minutes after payment." },
      { q: "Can I top up more than once?", a: "Yes. Order another pack whenever you need more traffic." },
      { q: "How do I pay?", a: "Top up your IP DOKAN wallet in taka and pay from your balance." },
    ],
    content: `## Supproxy GB Top-Up Plans and Prices

{{plans}}

## About Supproxy GB Top-Up

Supproxy top-ups are traffic packs: each one adds an amount of GB to your Supproxy balance. IP DOKAN shows the price in taka and lets you pay with a local wallet top-up instead of a dollar card.

Supproxy GB Top-Up is for existing Supproxy users who want to add traffic quickly and pay in BDT.

## What You Get with Supproxy GB Top-Up

- 7 top-up sizes
- Added through the DataImpulse API
- Prices in BDT and USD
- Pay from your wallet, no international card needed
- Related: [DataImpulse Proxy (Impulse API)](/product/dataimpulse-proxy-api)

## How to Order and Use It

1. Choose a top-up size.
2. Pay from your IP DOKAN wallet in BDT or USD.
3. Open your order to see the top-up details.
4. The GB is added to your Supproxy balance.

{{faq}}

## You May Also Need

[DataImpulse Proxy (Impulse API)](/product/dataimpulse-proxy-api) · [All discount panel packs](/discount-proxy-panel) · [Compare proxy types](/proxies)`,
  },
  [ISP_TRANSIT.slug]: {
    match: { proxyType: "isp" }, proxyType: "isp",
    name: ISP_TRANSIT.name, brand: "IP DOKAN", h1: ISP_TRANSIT.name,
    title: "ISP Proxy (Transit, 1 Gbps) – Monthly in BDT | IP DOKAN",
    description: "Static ISP transit proxies with dedicated IPs, 1 Gbps ports, HTTP/HTTPS and SOCKS5, and unlimited traffic. Monthly plans in BDT.",
    focusKeyword: "ISP transit proxy", secondaryKeywords: "ISP proxy 1 Gbps, isp proxy price in bangladesh",
    intro: "ISP Proxy (Transit) gives you a static US IP registered to an internet provider, on a 1 Gbps port, for a full month. IPs run on transit networks such as Cogent and Frontier in 6 US cities. It is our lowest-cost ISP plan, with HTTP/HTTPS, SOCKS5 and unlimited traffic.",
    faqTitle: `${ISP_TRANSIT.name} FAQ`,
    faq: [
      { q: "How is Transit different from Premium ISP?", a: "Transit has 1 Gbps ports and 6 US cities at a lower price. [Premium ISP](/product/premium-isp-proxy) has 10 Gbps ports, about 25 US and UK locations and more carrier choice." },
      { q: "Does the IP change during the month?", a: "No. Your IP stays the same for the whole plan." },
      { q: "Are UK IPs available on Transit?", a: "No. For UK IPs, choose [Premium ISP Proxy](/product/premium-isp-proxy)." },
    ],
    content: `## ${ISP_TRANSIT.name} Plans and Prices

{{plans}}

## About ${ISP_TRANSIT.name}

An ISP proxy combines an IP address registered to an internet provider with the speed and uptime of a data centre. The Transit plan keeps costs low by using transit carriers, while still giving you a dedicated, static IP that does not change during your plan.

Transit suits freelancers and small teams who need a fixed US IP for accounts and tools at the lowest ISP price. If you need a UK IP, a specific carrier or faster ports, choose [Premium ISP](/product/premium-isp-proxy).

## What You Get with ${ISP_TRANSIT.name}

- Static ISP IP for the whole month, dedicated to you
- 1 Gbps port
- 6 US cities, including New York, Los Angeles, Ashburn, Dallas and Chicago
- Networks: Cogent and Frontier
- HTTP/HTTPS and SOCKS5
- Unlimited traffic
- 11 package sizes, priced in BDT and USD
- Ready 3–5 minutes after payment

## How to Order and Use It

1. Choose a US city and package size.
2. Pay from your IP DOKAN wallet in BDT or USD.
3. Copy your IP, port, username and password from your account.
4. Add them to your browser, antidetect browser or tool and check your IP.

{{faq}}

## You May Also Need

[${ISP_PREMIUM.name}](/product/${ISP_PREMIUM.slug}) · [All ISP plans](/isp-proxy) · [Static Residential Proxy](/static-residential-proxy)`,
  },
  [ISP_PREMIUM.slug]: {
    match: { proxyType: "premium-isp" }, proxyType: "premium-isp",
    name: ISP_PREMIUM.name, brand: "IP DOKAN", h1: ISP_PREMIUM.name,
    title: "Premium ISP Proxy – 10 Gbps, Monthly in BDT | IP DOKAN",
    description: "Premium ISP proxies with static dedicated IPs, 10 Gbps ports, HTTP/HTTPS and SOCKS5, and unlimited traffic. Monthly plans in BDT or USD.",
    focusKeyword: "premium ISP proxy", secondaryKeywords: "10 Gbps ISP proxy, usa static ip bangladesh, verizon static ip",
    intro: "Premium ISP Proxy gives you a static ISP IP on a 10 Gbps port, with about 25 US and UK locations to choose from. You pick the carrier as well as the city, with networks such as Verizon, Frontier, Windstream and Spectrum. HTTP/HTTPS, SOCKS5 and unlimited traffic are included.",
    faqTitle: `${ISP_PREMIUM.name} FAQ`,
    faq: [
      { q: "Can I choose a specific carrier?", a: "Yes. Each location shows its network before you pay." },
      { q: "Is Premium ISP a residential proxy?", a: "No. It is an ISP-registered IP hosted on server hardware. For a home-connection IP, see [Static Residential Proxy](/static-residential-proxy)." },
      { q: "Which protocols work?", a: "HTTP/HTTPS and SOCKS5." },
    ],
    content: `## ${ISP_PREMIUM.name} Plans and Prices

{{plans}}

## About ${ISP_PREMIUM.name}

Premium ISP is our fastest ISP plan. Each IP is registered to a well-known internet provider, hosted on 10 Gbps infrastructure and assigned to you for the whole month. Being able to choose both city and carrier helps when an account or tool needs to appear from a specific network.

Premium ISP suits agencies and account managers who need a specific carrier or city, a UK IP, or faster ports than our [Transit plan](/product/${ISP_TRANSIT.slug}).

## What You Get with ${ISP_PREMIUM.name}

- Static ISP IP for the whole month, dedicated to you
- 10 Gbps port
- About 25 US and UK locations, including London, Birmingham and Manchester in the UK
- Carrier choice: Verizon, Frontier, Windstream, Spectrum and others
- HTTP/HTTPS and SOCKS5
- Unlimited traffic
- 11 plans, priced in BDT and USD

## How to Order and Use It

1. Choose a location and carrier.
2. Choose how many IPs you need.
3. Pay from your IP DOKAN wallet in BDT or USD.
4. Copy your login details from your account and start using the proxy.

{{faq}}

## You May Also Need

[${ISP_TRANSIT.name}](/product/${ISP_TRANSIT.slug}) · [All ISP plans](/isp-proxy) · [Static Residential Proxy](/static-residential-proxy)`,
  },
};

// The fields an SEO editor can change, shared by pages and products.
export const SEO_FIELDS = ["focusKeyword", "secondaryKeywords", "title", "description", "canonical", "h1", "intro", "content", "faqTitle", "faq", "schema", "ogImage", "imageAlt", "noindex"];
