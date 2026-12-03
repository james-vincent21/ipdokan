"use client";

import { useState } from "react";

// Settings for one delivered MyProxyApi order, shared by the customer profile and the admin panel:
// switch HTTP/HTTPS ↔ SOCKS5 and change the proxy username/password. Every proxy in the order changes.
export const protocolLabels = { http: "HTTP/HTTPS", socks5: "SOCKS5" };
const credentialPattern = "[A-Za-z0-9]{5,20}";

// "Expires 12 Jan 2027 (in 9 days)", "Expired 3 days ago", or the raw supplier text if it is not a date.
export function expiryText(value) {
  if (!value) return "Expiry date not available yet.";
  const time = Date.parse(String(value).replace(" ", "T"));
  if (!Number.isFinite(time)) return `Expires ${value}`;
  const days = Math.round((time - Date.now()) / 86400000);
  const date = new Date(time).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  if (days < 0) return `Expired ${date} (${-days} day${days === -1 ? "" : "s"} ago)`;
  return `Expires ${date} (${days === 0 ? "today" : `in ${days} day${days === 1 ? "" : "s"}`})`;
}

// `send(path, body)` makes the PATCH request (path is "proxy-protocol" or "proxy-credentials") and
// resolves with the JSON result or throws an Error with the message to show.
// `onChanged({ proxyProtocol?, deliveredCodes })` updates the caller's copy of the order.
// `expiresAt` (supplier end time) and `renew` ({ label, onClick, disabled, note }) add the renewal row.
export function ProxySettingsCard({ title, subtitle, protocol = "http", codes = [], send, onChanged, expiresAt = "", renew = null, children }) {
  const [editingLogin, setEditingLogin] = useState(false);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState({ text: "", error: false });
  const [copied, setCopied] = useState("");

  async function copy(code) {
    try { await navigator.clipboard.writeText(code); setCopied(code); window.setTimeout(() => setCopied((current) => current === code ? "" : current), 1600); }
    catch { setNote({ text: "Copy failed. Select the line and copy it manually.", error: true }); }
  }
  const finish = (result, fields) => {
    onChanged({ ...fields, deliveredCodes: result.deliveredCodes?.length ? result.deliveredCodes : codes });
    setNote({ text: result.message || "Saved.", error: Boolean(result.failed?.length) });
  };
  async function switchProtocol(next) {
    if (next === protocol || busy) return;
    setBusy("protocol"); setNote({ text: "", error: false });
    try { const result = await send("proxy-protocol", { protocol: next }); finish(result, { proxyProtocol: result.protocol || next }); }
    catch (error) { setNote({ text: error.message, error: true }); }
    finally { setBusy(""); }
  }
  async function saveLogin(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy("login"); setNote({ text: "", error: false });
    try {
      const result = await send("proxy-credentials", { username: form.get("username"), password: form.get("password") });
      finish(result, {});
      if (!result.failed?.length) setEditingLogin(false);
    } catch (error) { setNote({ text: error.message, error: true }); }
    finally { setBusy(""); }
  }

  return <article className="proxy-settings">
    <header className="proxy-settings-head">
      <div><strong>{title}</strong>{subtitle && <small>{subtitle}</small>}</div>
      <span className="proxy-settings-badge">{protocolLabels[protocol] || protocol}</span>
    </header>
    {children}
    {codes.length > 0 && <div className="proxy-settings-codes">{codes.map((code) => <div className="profile-code" key={code}><code>{code}</code><button type="button" onClick={() => copy(code)}>{copied === code ? "Copied" : "Copy"}</button></div>)}</div>}
    {(expiresAt || renew) && <div className="proxy-settings-row">
      <div><strong>Validity</strong><small>{expiryText(expiresAt)}</small></div>
      {renew && <div className="proxy-settings-renew">{renew.note && <small>{renew.note}</small>}<button type="button" className="invoice-download proxy-settings-save" disabled={renew.disabled || Boolean(busy)} onClick={renew.onClick}>{renew.label || "Renew"}</button></div>}
    </div>}
    <div className="proxy-settings-row">
      <div><strong>Protocol</strong><small>Applies to every proxy in this order.</small></div>
      <div className="proxy-protocol-select" role="radiogroup" aria-label="Proxy protocol"><div>
        {Object.entries(protocolLabels).map(([value, label]) => <button key={value} type="button" role="radio" aria-checked={protocol === value} className={protocol === value ? "is-selected" : ""} disabled={Boolean(busy)} onClick={() => switchProtocol(value)}>{busy === "protocol" && value !== protocol ? "Switching…" : label}</button>)}
      </div></div>
    </div>
    <div className="proxy-settings-row">
      <div><strong>Username &amp; password</strong><small>5–20 letters and numbers only.</small></div>
      {!editingLogin && <button type="button" className="invoice-download" disabled={Boolean(busy)} onClick={() => { setEditingLogin(true); setNote({ text: "", error: false }); }}>Change</button>}
    </div>
    {editingLogin && <form className="proxy-settings-form" onSubmit={saveLogin}>
      <label>New username<input name="username" required minLength={5} maxLength={20} pattern={credentialPattern} autoComplete="off" spellCheck={false} /></label>
      <label>New password<input name="password" required minLength={5} maxLength={20} pattern={credentialPattern} autoComplete="new-password" spellCheck={false} /></label>
      <div><button type="submit" className="invoice-download proxy-settings-save" disabled={Boolean(busy)}>{busy === "login" ? "Saving…" : "Save"}</button><button type="button" className="invoice-download" disabled={Boolean(busy)} onClick={() => setEditingLogin(false)}>Cancel</button></div>
    </form>}
    {note.text && <p className={`profile-order-hint${note.error ? " profile-order-wait" : ""}`} role="status">{note.text}</p>}
  </article>;
}
