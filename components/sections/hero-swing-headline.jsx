"use client";

import { useEffect, useRef } from "react";

// A pendulum hangs over the headline and swings across it. Its string is the wipe line:
// on one side the current message, on the other the next one, so every swing reveals a new message.
// messages[0] is the real <h1> (SEO); the others are decorative and hidden from assistive tech.

const AMPLITUDE = (30 * Math.PI) / 180; // swing angle either side of vertical
const SWING_MS = 3400; // one swing, extreme to extreme
const OVERSHOOT = 36; // px the string clears the text by at each extreme
const BOB_GAP = 46; // px from the headline's bottom to the bob
const HOLD_MS = 1400; // the SEO headline stays on its own this long before the first swing

// The site preloader (components/layout/site-preloader.jsx) marks <html> when it is gone.
const preloaderGone = () => {
  const html = document.documentElement.classList;
  return html.contains("pl-done") || html.contains("pl-skip") || !document.getElementById("site-preloader");
};

// "Headline – Tagline" → [headline, tagline]
function splitMessage(text) {
  const [headline, ...rest] = String(text).split(/\s+[–—-]\s+/);
  return [headline, rest.join(" – ")];
}

function Underlined({ text }) {
  const words = text.split(" ");
  const last = words.pop();
  return (
    <>
      {words.length ? `${words.join(" ")} ` : null}
      <span className="hx-underline">{last}<svg viewBox="0 0 240 18" preserveAspectRatio="none" aria-hidden="true"><path d="M3 14C58 4 150 1 237 9" /></svg></span>
    </>
  );
}

// Even messages: dark headline, blue tagline. Odd messages swap the colours, so the wipe line reads clearly.
function MessageLines({ text, alt }) {
  const [headline, tagline] = splitMessage(text);
  if (!tagline) return <span className="hx-line">{headline}</span>;
  return alt ? (
    <>
      <span className="hx-line"><span className="hx-blue">{headline}</span></span>
      <span className="sr-only"> – </span>
      <span className="hx-line">{tagline}</span>
    </>
  ) : (
    <>
      <span className="hx-line">{headline}</span>
      <span className="sr-only"> – </span>
      <span className="hx-line"><span className="hx-blue"><Underlined text={tagline} /></span></span>
    </>
  );
}

const GLOBE = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" />
    <path d="M3 12h18M12 3c2.6 2.5 3.9 5.5 3.9 9s-1.3 6.5-3.9 9c-2.6-2.5-3.9-5.5-3.9-9S9.4 5.5 12 3Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
  </svg>
);

export function HeroSwingHeadline({ id, messages }) {
  const stageRef = useRef(null);
  const armRef = useRef(null);
  const msgRefs = useRef([]);

  useEffect(() => {
    const stage = stageRef.current;
    const arm = armRef.current;
    const els = msgRefs.current.slice(0, messages.length).filter(Boolean);
    const count = els.length;
    if (!stage || !arm || count < 2) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const tanA = Math.tan(AMPLITUDE);
    let width = 0;
    let height = 0;
    let pivot = 0; // distance from the pivot down to the headline's top edge

    const measure = () => {
      width = stage.offsetWidth;
      height = stage.offsetHeight;
      // Far enough up that, at full swing, the string clears the text at its top edge.
      pivot = (width / 2 + OVERSHOOT) / tanA;
      arm.style.left = `${width / 2}px`;
      arm.style.top = `${-pivot}px`;
      arm.style.height = `${pivot + height + BOB_GAP}px`;
    };
    measure();
    stage.classList.add("is-swinging");

    let elapsed = 0;
    let last = performance.now();
    let raf = 0;
    let shownSwing = -1;

    const frame = (now) => {
      // rAF timestamps can be a little older than performance.now(): never let time run backwards.
      if (preloaderGone()) elapsed += Math.max(0, Math.min(now - last, 64));
      last = now;
      const phase = Math.max(0, elapsed - HOLD_MS) / SWING_MS;
      const swing = Math.floor(phase);
      const theta = -AMPLITUDE * Math.cos(Math.PI * phase); // starts at the left extreme
      const tan = Math.tan(theta);
      arm.style.transform = `rotate(${-theta}rad)`;

      // Where the string crosses the headline box, a little above and below it.
      const y0 = -80;
      const y1 = height + 80;
      const xa = width / 2 + (pivot + y0) * tan;
      const xb = width / 2 + (pivot + y1) * tan;
      const left = `polygon(-3000px ${y0}px, ${xa}px ${y0}px, ${xb}px ${y1}px, -3000px ${y1}px)`;
      const right = `polygon(${xa}px ${y0}px, 3000px ${y0}px, 3000px ${y1}px, ${xb}px ${y1}px)`;

      const current = swing % count;
      const next = (swing + 1) % count;
      const movingRight = swing % 2 === 0; // the new message fills in behind the string

      if (swing !== shownSwing) {
        shownSwing = swing;
        // Clip rather than hide, so the real <h1> never leaves the accessibility tree.
        els.forEach((el, i) => { if (i !== current && i !== next) el.style.clipPath = "inset(0 100% 0 0)"; });
      }
      els[current].style.clipPath = movingRight ? right : left;
      els[next].style.clipPath = movingRight ? left : right;
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const resize = new ResizeObserver(measure);
    resize.observe(stage);
    const seen = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()));
    seen.observe(stage);

    return () => {
      stop();
      resize.disconnect();
      seen.disconnect();
      stage.classList.remove("is-swinging");
      els.forEach((el) => { el.style.clipPath = ""; });
    };
  }, [messages]);

  return (
    <div className="hx-swing" ref={stageRef}>
      {messages.map((text, i) => {
        const Tag = i === 0 ? "h1" : "p";
        return (
          <Tag
            key={`${i}-${text}`}
            id={i === 0 ? id : undefined}
            aria-hidden={i === 0 ? undefined : "true"}
            className="hx-swing-msg"
            ref={(el) => { msgRefs.current[i] = el; }}
          >
            <MessageLines text={text} alt={i % 2 === 1} />
          </Tag>
        );
      })}
      <span className="hx-swing-arm" ref={armRef} aria-hidden="true">
        <span className="hx-swing-bob">{GLOBE}<i /></span>
      </span>
    </div>
  );
}
