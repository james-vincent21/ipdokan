// Hero background: houses on the left, a cell tower in the middle and server racks on the right,
// joined by dashed network links with data packets travelling along them. Plain SVG + CSS animation;
// the packets are hidden when the visitor prefers reduced motion (see .hero-city in globals.css).

const GROUND = 500;

// Lattice tower: two legs narrowing to the top, with X braces between levels.
const TOWER = { x: 640, base: 44, top: 150, topHalf: 6 };
const legX = (y, side) => TOWER.x + side * (TOWER.topHalf + ((TOWER.base - TOWER.topHalf) * (y - TOWER.top)) / (GROUND - TOWER.top));
const towerLevels = [GROUND, 430, 365, 305, 250, 200, 165];
const towerPath = [
  `M${legX(GROUND, -1)} ${GROUND}L${legX(TOWER.top, -1)} ${TOWER.top}`,
  `M${legX(GROUND, 1)} ${GROUND}L${legX(TOWER.top, 1)} ${TOWER.top}`,
  ...towerLevels.map((y) => `M${legX(y, -1)} ${y}H${legX(y, 1)}`),
  ...towerLevels.slice(0, -1).map((y, index) => {
    const next = towerLevels[index + 1];
    return `M${legX(y, -1)} ${y}L${legX(next, 1)} ${next}M${legX(y, 1)} ${y}L${legX(next, -1)} ${next}`;
  }),
].join("");

// Houses: left edge, width, wall top, roof peak.
const HOUSES = [
  { x: 50, w: 130, wall: 405, peak: 345, windows: [[72, 430], [138, 430]], door: [106, 455] },
  { x: 205, w: 92, wall: 438, peak: 392, windows: [[220, 455]], door: [258, 465] },
  { x: 320, w: 115, wall: 365, peak: 312, windows: [[338, 385], [397, 385], [338, 440]], door: [395, 452], lit: [0, 2] },
  { x: 460, w: 80, wall: 448, peak: 410, windows: [[474, 462]], door: [508, 470] },
];

// Office block between the tower and the racks.
const OFFICE = { x: 760, y: 290, w: 120, h: GROUND - 290 };
const officeWindows = Array.from({ length: 7 }, (_, row) => Array.from({ length: 4 }, (_, col) => [OFFICE.x + 14 + col * 26, OFFICE.y + 18 + row * 26, (row * 4 + col) % 3 !== 1])).flat();

// Server racks.
const RACKS = [1000, 1125, 1250].map((x) => ({ x, y: 262, w: 104, h: GROUND - 262 }));
const RACK_UNITS = 9;

// Network links (quadratic curves) and how long a packet takes to cross each.
const LINKS = [
  { d: "M1052 262Q850 110 640 170", dur: 3.6 },
  { d: "M1177 262Q900 40 640 170", dur: 4.4 },
  { d: "M1302 262Q1080 170 820 290", dur: 3.2 },
  { d: "M640 170Q460 190 377 312", dur: 2.8 },
  { d: "M640 170Q330 140 115 345", dur: 4.2 },
  { d: "M640 170Q430 260 251 392", dur: 3.4 },
  { d: "M640 170Q560 300 500 410", dur: 2.6 },
];

export function HeroNetworkCity() {
  return (
    <div className="hero-city" aria-hidden="true">
      <svg viewBox="0 0 1440 520" preserveAspectRatio="xMidYMax meet" focusable="false">
        <defs>
          <linearGradient id="hero-city-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3977ff" stopOpacity=".22" />
            <stop offset="1" stopColor="#3977ff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Network links behind everything, with packets running along them. */}
        <g className="hero-city-links">
          {LINKS.map((link) => <path key={link.d} d={link.d} />)}
        </g>
        <g className="hero-city-packets">
          {LINKS.map((link, index) => <circle key={link.d} r="3.2">
            <animateMotion dur={`${link.dur}s`} begin={`${-index * 0.7}s`} repeatCount="indefinite" path={link.d} />
          </circle>)}
        </g>

        {/* Houses */}
        {HOUSES.map((house, index) => {
          const right = house.x + house.w;
          return <g key={house.x} className="hero-city-house">
            <path className="hero-city-body" d={`M${house.x} ${GROUND}V${house.wall}L${house.x + house.w / 2} ${house.peak}L${right} ${house.wall}V${GROUND}Z`} />
            <path className="hero-city-roof" d={`M${house.x - 8} ${house.wall + 4}L${house.x + house.w / 2} ${house.peak - 6}L${right + 8} ${house.wall + 4}`} />
            {house.windows.map(([x, y], windowIndex) => <rect key={`${x}-${y}`} className={(house.lit || [0]).includes(windowIndex) ? "hero-city-window is-lit" : "hero-city-window"} x={x} y={y} width="20" height="18" rx="2" style={{ animationDelay: `${-index * 1.3 - windowIndex}s` }} />)}
            <rect className="hero-city-door" x={house.door[0]} y={house.door[1]} width="18" height={GROUND - house.door[1]} rx="2" />
            {/* Wi-Fi on the roof */}
            <g className="hero-city-wifi" transform={`translate(${house.x + house.w / 2} ${house.peak - 16})`}>
              <path d="M-9 -4a13 13 0 0 1 18 0M-5 0a7 7 0 0 1 10 0" />
              <circle cx="0" cy="4" r="1.6" />
            </g>
          </g>;
        })}

        {/* Cell tower */}
        <g className="hero-city-tower">
          <path className="hero-city-frame" d={towerPath} />
          <rect className="hero-city-body" x={TOWER.x - 16} y="168" width="8" height="34" rx="2" />
          <rect className="hero-city-body" x={TOWER.x + 8} y="168" width="8" height="34" rx="2" />
          <path className="hero-city-frame" d={`M${TOWER.x} ${TOWER.top}V118`} />
          <circle className="hero-city-beacon" cx={TOWER.x} cy="114" r="4" />
          <g className="hero-city-signal">
            {[26, 46, 66].map((radius, index) => <g key={radius} style={{ animationDelay: `${index * 0.45}s` }}>
              <path d={`M${TOWER.x - radius * 0.7} ${185 - radius * 0.7}a${radius} ${radius} 0 0 0 0 ${radius * 1.4}`} />
              <path d={`M${TOWER.x + radius * 0.7} ${185 - radius * 0.7}a${radius} ${radius} 0 0 1 0 ${radius * 1.4}`} />
            </g>)}
          </g>
        </g>

        {/* Office block */}
        <g className="hero-city-office">
          <rect className="hero-city-body" x={OFFICE.x} y={OFFICE.y} width={OFFICE.w} height={OFFICE.h} rx="3" />
          <path className="hero-city-frame" d={`M${OFFICE.x + 30} ${OFFICE.y}V${OFFICE.y - 22}M${OFFICE.x + 30} ${OFFICE.y - 22}h14`} />
          {officeWindows.map(([x, y, lit]) => <rect key={`${x}-${y}`} className={lit ? "hero-city-window is-lit" : "hero-city-window"} x={x} y={y} width="16" height="14" rx="1.5" style={{ animationDelay: `${-(x + y) % 7}s` }} />)}
        </g>

        {/* Server racks */}
        {RACKS.map((rack, rackIndex) => <g key={rack.x} className="hero-city-rack">
          <rect className="hero-city-body" x={rack.x} y={rack.y} width={rack.w} height={rack.h} rx="6" />
          <rect className="hero-city-frame-fill" x={rack.x - 4} y={rack.y - 8} width={rack.w + 8} height="10" rx="3" />
          {Array.from({ length: RACK_UNITS }, (_, unit) => {
            const y = rack.y + 12 + unit * 24;
            return <g key={unit}>
              <rect className="hero-city-unit" x={rack.x + 10} y={y} width={rack.w - 20} height="18" rx="2.5" />
              <path className="hero-city-vent" d={`M${rack.x + 42} ${y + 6}h34M${rack.x + 42} ${y + 12}h34`} />
              <circle className="hero-city-led" cx={rack.x + 20} cy={y + 9} r="2.6" style={{ animationDelay: `${-((unit * 7 + rackIndex * 3) % 10) / 6}s` }} />
              <circle className={(unit + rackIndex) % 3 === 0 ? "hero-city-led is-amber" : "hero-city-led is-cyan"} cx={rack.x + 30} cy={y + 9} r="2.6" style={{ animationDelay: `${-((unit * 5 + rackIndex) % 9) / 5}s` }} />
            </g>;
          })}
        </g>)}

        {/* Ground */}
        <rect x="0" y={GROUND} width="1440" height="20" fill="url(#hero-city-ground)" />
        <path className="hero-city-ground" d={`M0 ${GROUND}H1440`} />
      </svg>
    </div>
  );
}
