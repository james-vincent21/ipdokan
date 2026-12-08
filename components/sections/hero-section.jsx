import { HeroIpLookup } from "./hero-ip-lookup";
import { HeroNetworkCity } from "./hero-network-city";

const benefits = [
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="m13.2 2.8-8 11h6.1l-.6 7.4 8.1-11h-6.2l.6-7.4Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    ),
    title: "Instant Activation",
    text: "Get your proxy working in seconds. Connect and go.",
  },
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="5" y="10" width="14" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
    title: "Private & Secure",
    text: "Reliable connections for your work, browsing, and projects.",
  },
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3.5" y="4" width="17" height="16" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 8h8M8 12h3m2 0h3m-8 4h3m2 0h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
    title: "Plans for Every Need",
    text: "Explore proxy and server options in one convenient place.",
  },
];

export function HeroSection() {
  return (
    <section className="hero" id="home" aria-labelledby="hero-title">
      <div className="network-scene" aria-hidden="true">
        <div className="network-orb orb-one" />
        <div className="network-orb orb-two" />
      </div>
      <HeroNetworkCity />
      <div className="hero-glow" aria-hidden="true" />
      <div className="container hero-content">
        <h1 id="hero-title">Find the right IP.<br /><span>Get more done.</span></h1>
        <p className="hero-description">
          Explore proxy and server solutions built for speed, privacy, and
          reliability. Choose what works for you with IP DOKAN.
        </p>

        <div className="hero-tags" aria-label="Services">
          <span>ISP Proxy</span><span>Private Proxy</span><span>Residential</span>
          <span>Dedicated Servers</span><span>VPS</span>
        </div>

        <div className="hero-actions">
          <a className="button button-primary" href="#products">Explore services <span aria-hidden="true">→</span></a>
          <a className="button button-secondary" href="#support"><span aria-hidden="true">◉</span> Get support</a>
        </div>

        <div className="trust-row">
          <span className="trust-mark">IP<span>D</span></span>
          <span>One place for your proxy essentials</span>
          <span className="trust-divider" />
          <span className="trust-highlight">Simple. Reliable. Ready.</span>
        </div>

        <HeroIpLookup />

        <div className="benefit-grid">
          {benefits.map((benefit) => (
            <article className="benefit-card" key={benefit.title}>
              <span className="benefit-icon">{benefit.icon}</span>
              <div><h2>{benefit.title}</h2><p>{benefit.text}</p></div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
