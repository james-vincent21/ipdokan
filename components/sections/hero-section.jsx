import Link from "next/link";
import { HeroArt } from "./hero-art";
import { HeroIpLookup } from "./hero-ip-lookup";
import { HeroSearch } from "./hero-search";
import { HeroSwingHeadline } from "./hero-swing-headline";
import "@/styles/hero.css";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" };

const ICONS = {
  bolt: <path d="M13.4 2.5 4.8 13.6h6.3l-.7 7.9 8.8-11.4h-6.4l.6-7.6Z" fill="currentColor" />,
  shield: <><path d="M12 2.8 4.6 5.6v5.7c0 4.6 3 8.5 7.4 9.9 4.4-1.4 7.4-5.3 7.4-9.9V5.6L12 2.8Z" fill="currentColor" opacity=".9" /><path d="m8.6 12.1 2.3 2.3 4.6-4.8" stroke="#04112e" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></>,
  globe: <><circle cx="12" cy="12" r="9" {...stroke} /><path d="M3 12h18M12 3c2.6 2.5 3.9 5.5 3.9 9s-1.3 6.5-3.9 9c-2.6-2.5-3.9-5.5-3.9-9S9.4 5.5 12 3Z" {...stroke} /></>,
  support: <><path d="M4.5 13.5v-1.8a7.5 7.5 0 0 1 15 0v1.8" {...stroke} /><rect x="3.2" y="12.6" width="4.2" height="6.4" rx="1.8" fill="currentColor" /><rect x="16.6" y="12.6" width="4.2" height="6.4" rx="1.8" fill="currentColor" /><path d="M18.7 19c0 1.5-1.6 2.3-4.5 2.3" {...stroke} /></>,
  servers: <><rect x="3.5" y="3.5" width="17" height="5" rx="1.6" fill="currentColor" /><rect x="3.5" y="9.5" width="17" height="5" rx="1.6" fill="currentColor" opacity=".8" /><rect x="3.5" y="15.5" width="17" height="5" rx="1.6" fill="currentColor" opacity=".6" /><path d="M7 6h.01M7 12h.01M7 18h.01" stroke="#04112e" strokeWidth="2.2" strokeLinecap="round" /></>,
  wallet: <><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11V9" {...stroke} /><rect x="3.5" y="8" width="17" height="11.5" rx="2.6" fill="currentColor" /><circle cx="16.4" cy="13.8" r="1.4" fill="#04112e" /></>,
  telegram: <path d="m20.4 4.3-17 6.6c-1 .4-1 1.1-.2 1.4l4.3 1.3 1.7 5.1c.2.6.4.8.9.8.4 0 .6-.2.9-.4l2.1-2 4.3 3.2c.8.4 1.4.2 1.6-.7l2.9-13.7c.3-1.2-.4-1.7-1.5-1.6ZM9.2 13.3l8.4-5.3c.4-.3.8-.1.5.2l-7 6.4-.3 3-1.6-4.3Z" fill="currentColor" />,
};
const Icon = ({ name }) => <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>;

// Honest, checkable facts. Swap in real numbers (active proxies, customers…) when you have them.
const FEATURES = [
  ["bolt", "Ultra-Fast", "Activation"],
  ["shield", "Private &", "Dedicated IPs"],
  ["globe", "US, UK & EU", "Locations"],
  ["support", "Telegram & Chat", "Support"],
];
const STATS = [
  ["servers", "4", "Proxy types"],
  ["globe", "US · UK · EU", "IP locations"],
  ["bolt", "3–5 min", "Delivery after payment"],
  ["wallet", "৳ BDT / $ USD", "Pay from your wallet"],
];

// The pendulum in the headline swings these in after the SEO h1, one per swing ("Headline – Tagline").
const SWING_MESSAGES = [
  "Private Proxies – Only Yours",
  "ISP Proxies – Fast & Stable",
  "Static Residential – Real Home IPs",
  "US, UK & EU IPs – Pay in ৳ or $",
];

// h1 and intro come from Admin → SEO → Homepage (defaults in lib/seo-content.mjs).
// "Headline – Tagline": the headline is the first line, the tagline the second (blue, underlined last word).
// The swinging-pendulum reveal lives in hero-swing-headline.jsx.
export function HeroSection({ h1 = "Buy Proxies – Ready in 3–5 Minutes", intro = "" }) {
  return (
    <>
      <section className="hx" id="home" aria-labelledby="hero-title">
        <div className="hx-inner">
          <div className="hx-copy">
            <HeroSearch />
            <p className="hx-badge"><Icon name="bolt" /> Premium IP &amp; Proxy Solutions</p>
            <HeroSwingHeadline id="hero-title" messages={[h1, ...SWING_MESSAGES]} />
            {intro && <p className="hx-intro">{intro}</p>}

            <ul className="hx-features" aria-label="Why IP DOKAN">
              {FEATURES.map(([icon, top, bottom]) => <li key={top}><Icon name={icon} /><span>{top}<br />{bottom}</span></li>)}
            </ul>

            <div className="hx-actions">
              <Link className="hx-button hx-button-primary" href="/proxies">Explore Services <span aria-hidden="true">→</span></Link>
              <a className="hx-button hx-button-ghost" href="https://t.me/ipdokanbot" target="_blank" rel="noopener"><span className="hx-button-ring"><Icon name="telegram" /></span>Order on Telegram</a>
            </div>
          </div>
          <div className="hx-lookup">
            <HeroArt />
            <HeroIpLookup />
          </div>
        </div>
        <div className="hx-stats-wrap">
          <dl className="hx-stats">
            {STATS.map(([icon, value, label]) => <div key={label}><Icon name={icon} /><dt className="sr-only">{label}</dt><dd><strong>{value}</strong><span aria-hidden="true">{label}</span></dd></div>)}
          </dl>
        </div>
      </section>
    </>
  );
}
