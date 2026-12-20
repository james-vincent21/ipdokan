// A product description typed in Admin as plain text, shown organised: blank lines split it into blocks,
// a block of ✅ / • / - lines becomes a list, every other line keeps its own row, and links are clickable
// (bare https://… addresses, [label](href) and **bold** like the SEO text).
const BULLET = /^(✅|✔️?|☑️?|✓|•|▪️?|🔹|🔸|-|\*)\s+/u;
const INLINE = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;

// "https://9proxy.com/sign-up?x=1" → "9proxy.com/sign-up?x=1"
const shortUrl = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

function TextLink({ href, children }) {
  const external = /^https?:\/\//.test(href) && !/^https?:\/\/(www\.)?ipdokan\.com(\/|$)/.test(href);
  return <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{children}</a>;
}

function Inline({ text }) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    if (match[1]) parts.push(<TextLink key={match.index} href={match[2]}>{match[1]}</TextLink>);
    else if (match[3]) parts.push(<strong key={match.index}>{match[3]}</strong>);
    else parts.push(<TextLink key={match.index} href={match[4]}>{shortUrl(match[4])}</TextLink>);
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

export function ProductDescription({ text, className = "" }) {
  const blocks = String(text || "").trim().split(/\n\s*\n/).map((block) => block.split("\n").map((line) => line.trim()).filter(Boolean)).filter((lines) => lines.length);
  if (!blocks.length) return null;
  // A short first line followed by more text reads as the title ("🚀 Why buy 9Proxy from IPDokan?").
  const titled = blocks.length > 1 && blocks[0].length === 1 && blocks[0][0].length <= 70 && !/https?:\/\//.test(blocks[0][0]);
  return <div className={`product-description ${className}`.trim()}>
    {blocks.map((lines, index) => {
      if (index === 0 && titled) return <p key={index} className="product-description-title"><Inline text={lines[0]} /></p>;
      if (lines.every((line) => BULLET.test(line))) return <ul key={index} className="product-description-list">{lines.map((line, row) => {
        const marker = line.match(BULLET)[1];
        return <li key={row}><span aria-hidden="true">{/^[-*•▪]/.test(marker) ? "•" : marker}</span><span><Inline text={line.replace(BULLET, "")} /></span></li>;
      })}</ul>;
      return <div key={index} className="product-description-lines">{lines.map((line, row) => <p key={row}><Inline text={line} /></p>)}</div>;
    })}
  </div>;
}
