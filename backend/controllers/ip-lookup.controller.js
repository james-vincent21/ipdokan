import { isIP } from "node:net";

// Public IP lookup for the hero search box: GET /api/ip-lookup?ip=8.8.8.8
// With no ip it looks up the visitor's own address. The data comes from ipwho.is (no key needed;
// set IPWHOIS_KEY for a paid plan). Answers are cached for an hour and each visitor gets
// LIMIT lookups a minute, so the free quota is not used up by one person.

const CACHE_MS = 60 * 60 * 1000;
const CACHE_MAX = 2000;
const LIMIT = 20;
const WINDOW_MS = 60 * 1000;
const cache = new Map();
const hits = new Map();

const clean = (value) => String(value || "").trim().replace(/^::ffff:/i, "");

function allowed(visitor) {
  const now = Date.now();
  const entry = hits.get(visitor);
  if (!entry || now - entry.start > WINDOW_MS) {
    if (hits.size > 10000) hits.clear();
    hits.set(visitor, { start: now, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= LIMIT;
}

function remember(ip, data) {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(ip, { at: Date.now(), data });
}

async function lookup(ip) {
  const saved = cache.get(ip);
  if (saved && Date.now() - saved.at < CACHE_MS) return saved.data;
  const key = process.env.IPWHOIS_KEY ? `&key=${encodeURIComponent(process.env.IPWHOIS_KEY)}` : "";
  const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?lang=en${key}`, { signal: AbortSignal.timeout(6000) });
  const body = await response.json().catch(() => null);
  if (!body) throw new Error(`HTTP ${response.status}`);
  if (body.success === false) return { error: body.message || "No details for this IP address." };
  const data = {
    ip: body.ip,
    type: body.type,
    country: body.country,
    countryCode: body.country_code,
    flag: body.flag?.emoji || "",
    region: body.region,
    city: body.city,
    postal: body.postal,
    latitude: body.latitude,
    longitude: body.longitude,
    timezone: body.timezone?.id,
    isp: body.connection?.isp,
    org: body.connection?.org,
    asn: body.connection?.asn,
  };
  remember(ip, data);
  return data;
}

export async function ipLookup(req, res) {
  const visitor = clean(req.ip);
  const asked = clean(req.query.ip);
  const ip = asked || visitor;
  if (!isIP(ip)) return res.status(400).json({ error: "Enter a valid IPv4 or IPv6 address." });
  if (!allowed(visitor)) return res.status(429).json({ error: "Too many searches. Please wait a minute and try again." });
  try {
    const data = await lookup(ip);
    if (data.error) return res.status(422).json({ error: data.error === "Reserved range" ? "This is a private or reserved address, so it has no public location." : data.error });
    res.setHeader("Cache-Control", "no-store");
    return res.json({ ...data, mine: !asked || asked === visitor });
  } catch (error) {
    console.error("IP lookup failed:", error.message);
    return res.status(502).json({ error: "The IP lookup service is not answering. Please try again." });
  }
}
