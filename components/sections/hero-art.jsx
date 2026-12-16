// Hero artwork behind the IP lookup card: isometric servers, a globe, UK/EU flags, data lines and
// two info chips on a faint grid. Pure SVG, no JS.
// Coordinates are in "card units": the lookup card is the box (0,0)–(400,~250), so the art stays
// lined up with the card at any width (styles/hero.css positions .hxa from the card's width).

// Isometric box: top diamond centred on (cx, ty), half-width a, height h.
function box(cx, ty, a, h) {
  const b = a / 2;
  return {
    top: `M${cx - a} ${ty}L${cx} ${ty - b}L${cx + a} ${ty}L${cx} ${ty + b}Z`,
    left: `M${cx - a} ${ty}L${cx} ${ty + b}L${cx} ${ty + b + h}L${cx - a} ${ty + h}Z`,
    right: `M${cx} ${ty + b}L${cx + a} ${ty}L${cx + a} ${ty + h}L${cx} ${ty + b + h}Z`,
  };
}

// A point on a box face: f runs 0→1 across the face (left face: left corner → front edge), y down from the top.
const onLeft = (cx, ty, a, f, y) => [cx - a + f * a, ty + (f * a) / 2 + y];
const onRight = (cx, ty, a, f, y) => [cx + f * a, ty + a / 2 - (f * a) / 2 + y];
const seg = ([x1, y1], [x2, y2]) => `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;

function Pad({ cx, cy, a }) {
  const b = a / 2;
  return (
    <g className="hxa-pad">
      <ellipse cx={cx} cy={cy} rx={a * 1.15} ry={b * 1.15} fill="url(#hxa-glow)" />
      <path d={`M${cx - a} ${cy}L${cx} ${cy - b}L${cx + a} ${cy}L${cx} ${cy + b}Z`} fill="url(#hxa-pad)" stroke="#9cc4ff" strokeWidth="1" />
    </g>
  );
}

// A rack tower with glowing unit strips.
function Tower({ cx, ty, a, h, units }) {
  const f = box(cx, ty, a, h);
  const step = h / units;
  const strips = [];
  const lines = [];
  for (let i = 0; i < units; i += 1) {
    const y = step * i + step / 2;
    strips.push(seg(onLeft(cx, ty, a, 0.16, y), onLeft(cx, ty, a, 0.62, y)));
    strips.push(seg(onRight(cx, ty, a, 0.12, y), onRight(cx, ty, a, 0.3, y)));
    if (i) lines.push(seg(onLeft(cx, ty, a, 0, step * i), onLeft(cx, ty, a, 1, step * i)), seg(onRight(cx, ty, a, 0, step * i), onRight(cx, ty, a, 1, step * i)));
  }
  return (
    <g>
      <path d={f.left} fill="url(#hxa-left)" />
      <path d={f.right} fill="url(#hxa-right)" />
      <path d={lines.join("")} stroke="#7ea6ff" strokeOpacity=".28" strokeWidth="1" />
      <path className="hxa-leds" d={strips.join("")} stroke="#9fd0ff" strokeWidth="2.4" strokeLinecap="round" filter="url(#hxa-blur-s)" />
      <path d={strips.join("")} stroke="#e4f2ff" strokeWidth="1.1" strokeLinecap="round" />
      <path d={f.top} fill="url(#hxa-top)" stroke="#fff" strokeWidth="1" />
      <path d={`${f.left}${f.right}`} fill="none" stroke="#b9d4ff" strokeOpacity=".45" strokeWidth=".8" />
    </g>
  );
}

// Stacked 1U servers with a gap between each.
function Stack({ cx, ty, a, slabs, thick, gap }) {
  return (
    <g>
      {Array.from({ length: slabs }, (_, i) => slabs - 1 - i).map((i) => {
        const t = ty + i * (thick + gap);
        const f = box(cx, t, a, thick);
        const led = onRight(cx, t, a, 0.7, thick / 2);
        return (
          <g key={i}>
            <path d={f.left} fill="url(#hxa-left)" />
            <path d={f.right} fill="url(#hxa-right)" />
            <path d={seg(onLeft(cx, t, a, 0.14, thick / 2), onLeft(cx, t, a, 0.7, thick / 2))} stroke="#9fd0ff" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx={led[0]} cy={led[1]} r="1.6" fill="#35e07f" className="hxa-blink" style={{ animationDelay: `${i * -0.4}s` }} />
            <path d={f.top} fill="url(#hxa-top)" stroke="#fff" strokeWidth=".9" />
          </g>
        );
      })}
    </g>
  );
}

function starPath(cx, cy, r) {
  let d = "";
  for (let i = 0; i < 10; i += 1) {
    const rr = i % 2 ? r * 0.42 : r;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i ? "L" : "M"}${(cx + rr * Math.cos(ang)).toFixed(2)} ${(cy + rr * Math.sin(ang)).toFixed(2)}`;
  }
  return `${d}Z`;
}
const EU_STARS = Array.from({ length: 12 }, (_, i) => {
  const ang = (i * Math.PI) / 6;
  return starPath(Math.cos(ang) * 12, Math.sin(ang) * 12, 2.6);
}).join("");

function Flag({ cx, cy, r, id, children }) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <circle r={r + 6} fill="url(#hxa-glow)" />
      <clipPath id={id}><circle r={r} /></clipPath>
      <g clipPath={`url(#${id})`}>{children}</g>
      <circle r={r} fill="none" stroke="#fff" strokeWidth="3" />
      <circle r={r + 1.6} fill="none" stroke="#9cc4ff" strokeOpacity=".6" strokeWidth=".8" />
    </g>
  );
}

const LINES = [
  "M-30 -47L-62 -31L-62 8", // delivery chip → left tower
  "M190 -64L233 -42", // globe → right tower
  "M140 -66L100 -86L40 -86", // globe → chip
  "M-110 236L-66 258", // bolt → server stack
  "M22 292L96 292", // stack → UK
  "M136 302L172 330", // UK → EU
  "M211 342L250 342", // EU → info card
  "M374 300L440 300L470 285", // info card → off to the right
  "M334 -48L420 -5", // right tower → right
  "M-70 186L-70 202L-50 212", // left tower → stack
];

export function HeroArt() {
  const right = box(285, -72, 52, 150);
  return (
    <svg className="hxa" viewBox="-200 -140 700 540" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="hxa-grid" width="34" height="34" patternUnits="userSpaceOnUse" x="-200" y="-140">
          <path className="hxa-grid-line" d="M34 0H0V34" stroke="#4f7fe0" strokeOpacity=".22" strokeWidth="1" />
        </pattern>
        <radialGradient id="hxa-fade" cx=".58" cy=".48" r=".55">
          <stop offset=".35" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id="hxa-mask"><rect x="-200" y="-140" width="700" height="540" fill="url(#hxa-fade)" /></mask>
        <radialGradient id="hxa-bloom" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#5b9bff" stopOpacity=".34" />
          <stop offset="1" stopColor="#5b9bff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hxa-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#62a8ff" stopOpacity=".55" />
          <stop offset="1" stopColor="#62a8ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hxa-left" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3466dc" />
          <stop offset="1" stopColor="#12266a" />
        </linearGradient>
        <linearGradient id="hxa-right" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d3d9c" />
          <stop offset="1" stopColor="#0a1847" />
        </linearGradient>
        <linearGradient id="hxa-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#b7d2ff" />
        </linearGradient>
        <linearGradient id="hxa-pad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eaf3ff" stopOpacity=".95" />
          <stop offset="1" stopColor="#a9cbff" stopOpacity=".7" />
        </linearGradient>
        <radialGradient id="hxa-earth" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#9fd0ff" />
          <stop offset=".5" stopColor="#2f7cf0" />
          <stop offset="1" stopColor="#0b2f86" />
        </radialGradient>
        <linearGradient id="hxa-bolt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb070" />
          <stop offset="1" stopColor="#e8690b" />
        </linearGradient>
        <filter id="hxa-blur-s" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" /></filter>
        <filter id="hxa-blur-l" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9" /></filter>
        <filter id="hxa-shadow" x="-30%" y="-30%" width="160%" height="180%">
          <feDropShadow dx="0" dy="8" stdDeviation="9" floodColor="#1f3e80" floodOpacity=".16" />
        </filter>
      </defs>

      {/* Grid and soft light */}
      <rect x="-200" y="-140" width="700" height="540" fill="url(#hxa-grid)" mask="url(#hxa-mask)" />
      <ellipse className="hxa-bloom" cx="210" cy="130" rx="300" ry="220" fill="url(#hxa-bloom)" />

      {/* Data lines: a faint rail with packets running along it */}
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d={LINES.join("")} stroke="#8fb6ff" strokeOpacity=".55" strokeWidth="1.3" />
        <path className="hxa-flow" d={LINES.join("")} stroke="#2f86ff" strokeWidth="2.6" />
      </g>

      {/* Server tower behind the card, top right */}
      <g className="hxa-float hxa-float-2">
        <Pad cx={285} cy={-72 + 150} a={76} />
        <Tower cx={285} ty={-72} a={52} h={150} units={7} />
        <ellipse cx="285" cy="-74" rx="40" ry="16" fill="#9fd0ff" opacity=".55" filter="url(#hxa-blur-l)" />
        <path d={right.top} fill="url(#hxa-top)" stroke="#fff" />
      </g>

      {/* Globe */}
      <g className="hxa-float"><g transform="translate(166 -72)">
        <circle r="34" fill="url(#hxa-glow)" />
        <circle r="25" fill="url(#hxa-earth)" />
        <g stroke="#fff" strokeOpacity=".4" strokeWidth=".9">
          <ellipse rx="25" ry="9" /><ellipse rx="10" ry="25" /><path d="M0 -25V25M-25 0H25" />
        </g>
        <path d="M-15 -12c5-6 12-6 15-2 2 4-3 6-1 10 2 5-4 9-9 6-4-3-9-8-5-14ZM6 4c5-2 11 0 12 5 0 5-6 9-11 7-4-2-5-10-1-12ZM8 -19c4-1 9 1 10 4-3 1-7 1-10-4Z" fill="#d9f0ff" fillOpacity=".75" />
        <circle r="25" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.2" />
      </g></g>

      {/* Tall tower, left of the card */}
      <g className="hxa-float hxa-float-3">
        <Pad cx={-70} cy={30 + 125} a={62} />
        <ellipse cx="-70" cy="22" rx="38" ry="18" fill="#7fbcff" opacity=".7" filter="url(#hxa-blur-l)" />
        <Tower cx={-70} ty={30} a={42} h={125} units={6} />
      </g>

      {/* Stack of 1U servers, below it */}
      <g className="hxa-float hxa-float-2">
        <Pad cx={-20} cy={228 + 3 * 22 + 15} a={66} />
        <Stack cx={-20} ty={228} a={44} slabs={4} thick={15} gap={7} />
      </g>

      {/* Lightning bolt */}
      <g className="hxa-float hxa-float-3"><g transform="translate(-124 208)">
        <path d="M14 0 0 26h11l-4 22 19-30H14l4-18Z" fill="#f58a3c" filter="url(#hxa-blur-s)" opacity=".7" />
        <path d="M14 0 0 26h11l-4 22 19-30H14l4-18Z" fill="url(#hxa-bolt)" />
      </g></g>

      {/* UK and EU flags */}
      <g filter="url(#hxa-shadow)">
        <Flag cx={116} cy={294} r={20} id="hxa-uk">
          <rect x="-24" y="-24" width="48" height="48" fill="#012169" />
          <path d="M-24 -24 24 24M24 -24-24 24" stroke="#fff" strokeWidth="8" />
          <path d="M-24 -24 24 24M24 -24-24 24" stroke="#c8102e" strokeWidth="2.6" />
          <path d="M0 -24V24M-24 0H24" stroke="#fff" strokeWidth="11" />
          <path d="M0 -24V24M-24 0H24" stroke="#c8102e" strokeWidth="6.5" />
        </Flag>
        <Flag cx={190} cy={342} r={20} id="hxa-eu">
          <rect x="-24" y="-24" width="48" height="48" fill="#003399" />
          <path d={EU_STARS} fill="#ffcc00" />
        </Flag>
      </g>

      {/* "3–5 min delivery" chip, above the card */}
      <g filter="url(#hxa-shadow)" transform="translate(-36 -64)">
        <rect className="hxa-chip" width="128" height="32" rx="16" fill="#fff" stroke="#dbe7fb" />
        <path d="M21.5 8 14 18h6l-1.6 7 7.6-10h-6l1.5-7Z" fill="#e8690b" />
        <text x="32" y="20.5" className="hxa-text hxa-ink" fontSize="11.5" fontWeight="600" fill="#17324d">3–5 min delivery</text>
      </g>

      {/* Sample IP card, under the card's right side */}
      <g filter="url(#hxa-shadow)" transform="translate(250 268)">
        <rect className="hxa-chip" width="124" height="96" rx="11" fill="#fff" stroke="#dbe7fb" />
        <g className="hxa-text hxa-ink" fontSize="10.5" fontWeight="600" fill="#17324d">
          <path d="M17 13.5a4.5 4.5 0 0 0-4.5 4.5c0 3.4 4.5 8 4.5 8s4.5-4.6 4.5-8a4.5 4.5 0 0 0-4.5-4.5Zm0 6.2a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4Z" fill="#0b6fd8" />
          <text x="29" y="23">192.168.1.1</text>
          <path className="hxa-divider" d="M10 32.5H114M10 63.5H114" stroke="#e7eefb" />
          <g transform="translate(10 42)">
            <rect width="14" height="10" rx="1.5" fill="#fff" stroke="#e1e6ef" strokeWidth=".5" />
            <path d="M0 1h14M0 4h14M0 7h14" stroke="#c8102e" strokeWidth="1.4" />
            <rect width="6.5" height="5.5" fill="#3c3b6e" />
          </g>
          <text x="29" y="51">US • NY • ISP</text>
          <circle cx="17" cy="78" r="5" fill="none" stroke="#22b07d" strokeWidth="1.6" />
          <path d="M17 75.4V78l1.8 1.3" stroke="#22b07d" strokeWidth="1.4" strokeLinecap="round" />
          <text x="29" y="82">99.9% Uptime</text>
        </g>
      </g>
    </svg>
  );
}
