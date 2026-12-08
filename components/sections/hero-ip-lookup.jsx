"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// The hero's IP search: anyone can look up an IP address (location, ISP, ASN, timezone).
// On load it shows the visitor's own IP. While typing, a complete IP address is looked up by itself
// once the visitor pauses for DEBOUNCE_MS (Enter or Search looks up at once). Data: the API's /api/ip-lookup.
const DEBOUNCE_MS = 600;
const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

const show = (value) => (value === undefined || value === null || value === "" ? "—" : String(value));

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
// Only complete addresses are searched while typing, so "8.8." does not show an error.
function isCompleteIp(value) {
  if (IPV4.test(value)) return true;
  if (!value.includes(":") || !/^[0-9a-f:.]+$/i.test(value)) return false;
  try { new URL(`http://[${value}]/`); return true; } catch { return false; }
}

// An empty ip looks up the visitor's own address.
async function fetchLookup(ip, signal) {
  const params = ip ? `?ip=${encodeURIComponent(ip)}` : "";
  const response = await fetch(`${apiUrl}/api/ip-lookup${params}`, { cache: "no-store", signal });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Could not look up this IP address.");
  return body;
}

export function HeroIpLookup() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const request = useRef(null);
  const mine = useRef(null); // the visitor's own IP, shown again when the box is cleared
  const lastSearched = useRef("");

  const run = useCallback(async (ip) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    lastSearched.current = ip;
    setLoading(true);
    setError("");
    try {
      setResult(await fetchLookup(ip, controller.signal));
    } catch (caught) {
      if (caught.name === "AbortError") return;
      setResult(null);
      setError(caught.message || "Could not look up this IP address.");
    } finally {
      if (request.current === controller) setLoading(false);
    }
  }, []);

  // On load: the visitor's own IP. If it is private (local network), just wait for a search.
  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    fetchLookup("", controller.signal)
      .then((body) => { mine.current = body; setResult(body); })
      .catch(() => {})
      .finally(() => { if (request.current === controller) setLoading(false); });
    return () => controller.abort();
  }, []);

  // Debounced search while typing.
  useEffect(() => {
    const ip = query.trim();
    if (!isCompleteIp(ip) || ip === lastSearched.current) return undefined;
    const timer = setTimeout(() => run(ip), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, run]);

  function change(event) {
    const value = event.target.value;
    setQuery(value);
    const ip = value.trim();
    // A complete IP will be searched after the pause: show "Searching…" right away.
    if (isCompleteIp(ip) && ip !== lastSearched.current) { setLoading(true); setError(""); } else if (ip && !isCompleteIp(ip)) setLoading(false);
    if (ip) return;
    // Cleared: stop any search and show the visitor's own IP again.
    request.current?.abort();
    lastSearched.current = "";
    setLoading(false);
    setError("");
    setResult(mine.current);
  }

  function submit(event) {
    event.preventDefault();
    const ip = query.trim();
    if (!ip) { setError("Enter an IP address, for example 8.8.8.8."); return; }
    run(ip);
  }

  async function copy() {
    if (!result?.ip) return;
    try {
      await navigator.clipboard.writeText(result.ip);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard blocked: nothing to do */ }
  }

  const place = result ? [result.city, result.region, result.country].filter(Boolean).join(", ") : "";
  const rows = result ? [
    ["Country", `${result.flag ? `${result.flag} ` : ""}${show(result.country)}`],
    ["Region", show(result.region)],
    ["City", show(result.city)],
    ["ISP", show(result.isp)],
    ["Organization", show(result.org)],
    ["ASN", result.asn ? `AS${result.asn}` : "—"],
    ["Timezone", show(result.timezone)],
    ["Coordinates", result.latitude != null && result.longitude != null ? `${Number(result.latitude).toFixed(4)}, ${Number(result.longitude).toFixed(4)}` : "—"],
  ] : [];

  return (
    <section className="hero-lookup" aria-labelledby="hero-lookup-title">
      <div className="hero-lookup-head">
        <span className="hero-lookup-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
        </span>
        <div>
          <h2 id="hero-lookup-title">IP Lookup</h2>
          <p>Search any IPv4 or IPv6 address</p>
        </div>
      </div>

      <form className="hero-lookup-form" onSubmit={submit} role="search">
        <label className="sr-only" htmlFor="hero-lookup-input">IP address</label>
        <svg className="hero-lookup-search" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
        <input
          id="hero-lookup-input"
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck="false"
          placeholder="e.g. 8.8.8.8"
          value={query}
          maxLength={45}
          onChange={change}
        />
        <button className="button button-primary" type="submit" disabled={loading}>{loading ? "Searching…" : "Search"}</button>
      </form>
      {query.trim() && !isCompleteIp(query.trim()) ? <p className="hero-lookup-hint">Keep typing — it searches by itself once the IP is complete.</p> : null}

      <div className="hero-lookup-body" aria-live="polite">
        {error ? <p className="hero-lookup-error" role="alert">{error}</p> : null}
        {!error && result ? <>
          <div className="hero-lookup-ip">
            <div>
              <span>{result.mine ? "Your IP address" : "IP address"}{result.type ? ` · ${result.type}` : ""}</span>
              <strong>{result.ip}</strong>
              {place ? <small>{place}</small> : null}
            </div>
            <button type="button" className="hero-lookup-copy" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
          </div>
          <dl className="hero-lookup-grid">
            {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd title={value}>{value}</dd></div>)}
          </dl>
        </> : null}
        {!error && !result ? <p className="hero-lookup-empty">{loading ? "Finding your IP…" : "Type an IP address and press Search to see its location, ISP and more."}</p> : null}
      </div>
    </section>
  );
}
