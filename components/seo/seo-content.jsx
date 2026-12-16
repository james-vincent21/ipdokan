import Link from "next/link";
import { formatBdt, formatUsd } from "@/lib/seo";
import { productHref } from "@/lib/proxy-links";

// Renders page text written in the SEO sheet / Admin → SEO (format: see lib/seo-content.mjs).

const TOKEN_RE = /^\{\{\s*([a-z]+)(?::([a-z0-9-]+))?\s*\}\}$/i;

export function JsonLd({ data }) {
  const list = (Array.isArray(data) ? data : [data]).filter(Boolean);
  if (!list.length) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(list.length === 1 ? list[0] : list).replace(/</g, "\\u003c") }} />;
}

function SmartLink({ href, children }) {
  if (/^https?:\/\//.test(href)) return <a href={href} target="_blank" rel="noopener">{children}</a>;
  if (/^mailto:/.test(href)) return <a href={href}>{children}</a>;
  return <Link href={href}>{children}</Link>;
}

// Inline text: [label](href), **bold** and {{price:type}}.
export function RichText({ text, prices = {} }) {
  const withPrices = String(text || "").replace(/\{\{\s*price:([a-z-]+)\s*\}\}/gi, (_match, key) => (prices[key] ? formatBdt(prices[key]) : "see plans"));
  const parts = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let match;
  while ((match = re.exec(withPrices))) {
    if (match.index > last) parts.push(withPrices.slice(last, match.index));
    parts.push(match[1] ? <SmartLink key={match.index} href={match[2]}>{match[1]}</SmartLink> : <strong key={match.index}>{match[3]}</strong>);
    last = re.lastIndex;
  }
  if (last < withPrices.length) parts.push(withPrices.slice(last));
  return <>{parts}</>;
}

export function PlanTable({ rows, currencyNote = true, buyHref = "#order" }) {
  if (!rows?.length) return <p className="seo-note">Plans and prices are shown in the order box above.</p>;
  const perIp = rows.some((row) => row.ips > 1);
  return <div className="seo-table-wrap"><table className="seo-table seo-plan-table">
    <thead><tr><th scope="col">Plan</th><th scope="col">Price (BDT)</th>{perIp && <th scope="col">Per IP</th>}<th scope="col">Price (USD)</th><th scope="col"><span className="sr-only">Order</span></th></tr></thead>
    <tbody>{rows.map((row) => <tr key={row.name}>
      <th scope="row">{row.name}</th>
      <td>{row.priceBdt > 0 ? formatBdt(row.priceBdt) : "Ask us"}</td>
      {perIp && <td>{row.priceBdt > 0 && row.ips > 0 ? formatBdt(Math.round((row.priceBdt / row.ips) * 100) / 100) : "—"}</td>}
      <td>{row.priceUsd > 0 ? formatUsd(row.priceUsd) : "Ask us"}</td>
      <td>{row.available ? <a className="seo-table-buy" href={buyHref}>Buy now</a> : <span className="seo-muted">Out of stock</span>}</td>
    </tr>)}</tbody>
  </table>{currencyNote && <p className="seo-note">Prices before the checkout service fee. Pay in BDT or USD from your IP DOKAN wallet.</p>}</div>;
}

function priceRange(product) {
  const rows = product.variants?.length ? product.variants : [product];
  const bdt = rows.map((row) => Number(row.priceBdt)).filter((value) => value > 0);
  const usd = rows.map((row) => Number(row.priceUsd ?? row.price)).filter((value) => value > 0);
  if (!bdt.length && !usd.length) return "Contact us for price";
  const from = bdt.length ? formatBdt(Math.min(...bdt)) : formatUsd(Math.min(...usd));
  return rows.length > 1 ? `From ${from}` : from;
}

// Server-rendered product cards with plain links, so search engines see every product.
export function ProductCards({ products, emptyText = "No products are available in this category yet." }) {
  if (!products?.length) return <p className="seo-note">{emptyText}</p>;
  return <div className="seo-product-grid">{products.map((product) => {
    const href = productHref(product);
    return <article className="seo-product-card" key={product.id}>
      <Link className="seo-product-art" href={href} tabIndex={-1} aria-hidden="true">
        {product.imageUrl ? <img src={product.imageUrl} alt={product.name} loading="lazy" /> : <span>{product.name?.trim()?.charAt(0).toUpperCase() || "P"}</span>}
      </Link>
      <div className="seo-product-info">
        <h3><Link href={href}>{product.name}</Link></h3>
        <p className="seo-muted">{product.brand && product.brand.toLowerCase() !== product.name.toLowerCase() ? product.brand : product.category}{product.variants?.length > 1 ? ` · ${product.variants.length} plans` : ""}</p>
        <strong>{priceRange(product)}</strong>
        <Link className="seo-product-buy" href={href}>View plans</Link>
      </div>
    </article>;
  })}</div>;
}

export function Faq({ title, faq, prices }) {
  const items = (faq || []).filter((item) => item.q && item.a);
  if (!items.length) return null;
  return <section className="seo-faq" id="faq" aria-labelledby="seo-faq-title">
    <h2 id="seo-faq-title">{title || "Frequently Asked Questions"}</h2>
    <div className="seo-faq-list">{items.map((item) => <details className="seo-faq-item" name="seo-faq" key={item.q}>
      <summary><h3>{item.q}</h3><span aria-hidden="true">+</span></summary>
      <div className="seo-faq-answer"><p><RichText text={item.a} prices={prices} /></p></div>
    </details>)}</div>
  </section>;
}

export function CtaButtons() {
  return <div className="seo-cta"><Link className="button button-primary" href="/proxies">Choose a Plan <span aria-hidden="true">→</span></Link><a className="button button-secondary" href="https://t.me/ipdokanbot" target="_blank" rel="noopener">Order on Telegram</a></div>;
}

function parseBlocks(content) {
  return String(content || "").replace(/\r\n?/g, "\n").split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
}

// `context`: prices, plans ({ default, <proxy type>: rows }), products (cards node), faq, faqTitle.
export function SeoContent({ content, context = {} }) {
  const { prices = {}, plans = {}, products = null, faq, faqTitle } = context;
  const parsed = parseBlocks(content);
  const faqPlaced = parsed.some((block) => TOKEN_RE.exec(block)?.[1] === "faq");
  const blocks = parsed.map((block, index) => {
    // Lines the owner still has to fill in stay hidden on the site.
    if (block.includes("[OWNER:")) return null;
    const token = block.match(TOKEN_RE);
    if (token) {
      const [, name, arg] = token;
      if (name === "faq") return <Faq key={index} title={faqTitle} faq={faq} prices={prices} />;
      if (name === "plans") return <PlanTable key={index} rows={arg ? plans[arg] : plans.default} />;
      if (name === "products") return <div key={index}>{products}</div>;
      if (name === "cta") return <CtaButtons key={index} />;
      return null;
    }
    if (block.startsWith("### ")) return <h3 key={index}><RichText text={block.slice(4)} prices={prices} /></h3>;
    if (block.startsWith("## ")) return <h2 key={index}><RichText text={block.slice(3)} prices={prices} /></h2>;
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    if (lines.every((line) => line.startsWith("- "))) return <ul key={index}>{lines.map((line) => <li key={line}><RichText text={line.slice(2)} prices={prices} /></li>)}</ul>;
    if (lines.every((line) => /^\d+\.\s/.test(line))) return <ol key={index}>{lines.map((line) => <li key={line}><RichText text={line.replace(/^\d+\.\s/, "")} prices={prices} /></li>)}</ol>;
    if (lines.every((line) => line.startsWith("|"))) {
      const rows = lines.map((line) => line.replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim())).filter((cells) => !cells.every((cell) => /^:?-{2,}:?$/.test(cell)));
      const [head, ...body] = rows;
      return <div className="seo-table-wrap" key={index}><table className="seo-table">
        <thead><tr>{head.map((cell) => <th scope="col" key={cell}><RichText text={cell} prices={prices} /></th>)}</tr></thead>
        <tbody>{body.map((cells, rowIndex) => <tr key={rowIndex}>{cells.map((cell, cellIndex) => cellIndex === 0 ? <th scope="row" key={cellIndex}><RichText text={cell} prices={prices} /></th> : <td key={cellIndex}><RichText text={cell} prices={prices} /></td>)}</tr>)}</tbody>
      </table></div>;
    }
    return <p key={index}>{lines.map((line, lineIndex) => <span key={lineIndex}>{lineIndex > 0 && <br />}<RichText text={line} prices={prices} /></span>)}</p>;
  });
  return <div className="seo-content">{blocks}{!faqPlaced && <Faq title={faqTitle} faq={faq} prices={prices} />}</div>;
}

// The heading of an SEO page: breadcrumb, H1 and intro paragraph.
export function SeoHeader({ crumbs, h1, intro, prices, children }) {
  return <header className="seo-header">
    {crumbs?.length > 0 && <nav className="seo-breadcrumbs" aria-label="Breadcrumb"><ol>{crumbs.map((crumb, index) => <li key={crumb.path}>{index < crumbs.length - 1 ? <Link href={crumb.path}>{crumb.name}</Link> : <span aria-current="page">{crumb.name}</span>}</li>)}</ol></nav>}
    <h1>{h1}</h1>
    {intro && <p className="seo-intro"><RichText text={intro} prices={prices} /></p>}
    {children}
  </header>;
}
