"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

// Binance Pay checkout step (/pay/binance?ref=…): shows the Pay ID, QR and exact USDT amount, then checks
// the Binance Pay Order ID the customer enters (backend/controllers/binance.controller.js).
export function BinancePayPage() {
  const refValue = useRef("");
  const [info, setInfo] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState({ text: "", error: false });
  const [copied, setCopied] = useState("");

  const load = useCallback(async (value) => {
    try {
      await Promise.resolve();
      if (!value) throw new Error("This payment link is incomplete.");
      const response = await fetch(`${apiUrl}/api/payments/binance/${encodeURIComponent(value)}`, { credentials: "include", cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) throw new Error("Please sign in to see this payment.");
      if (!response.ok) throw new Error(result.error || "Could not load this payment.");
      setInfo(result);
    } catch (error) { setLoadError(error.message); }
  }, []);

  useEffect(() => {
    refValue.current = new URLSearchParams(window.location.search).get("ref") || "";
    load(refValue.current);
  }, [load]);

  async function copy(text, key) {
    try { await navigator.clipboard.writeText(text); setCopied(key); window.setTimeout(() => setCopied((current) => current === key ? "" : current), 1600); }
    catch { setNote({ text: "Copy failed. Select the text and copy it manually.", error: true }); }
  }

  async function confirm(event) {
    event.preventDefault();
    setBusy(true); setNote({ text: "", error: false });
    try {
      const response = await fetch(`${apiUrl}/api/payments/binance/${encodeURIComponent(refValue.current)}/confirm`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ transactionId: transactionId.trim() }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not confirm the payment.");
      setInfo((current) => ({ ...current, status: result.status }));
      if (result.status === "on_hold") { setNote({ text: result.error || "Your payment is on hold for review.", error: true }); return; }
      if (info?.kind === "topup") { if (result.status === "paid") window.setTimeout(() => window.location.assign(`/wallet?topup=${encodeURIComponent(info.topupId)}`), 1500); return; }
      const ids = (info?.orders || []).map((order) => order.id).join(",");
      window.setTimeout(() => window.location.assign(`/profile?payment=binance&orderIds=${encodeURIComponent(ids)}`), 1500);
    } catch (error) { setNote({ text: error.message, error: true }); }
    finally { setBusy(false); }
  }

  if (loadError) return <main className="binance-pay-page"><section className="binance-pay-card"><p role="alert">{loadError}</p><Link className="profile-home-link" href="/checkout">Back to checkout</Link></section></main>;
  if (!info) return <main className="binance-pay-page"><section className="binance-pay-card" aria-busy="true"><p>Loading payment…</p></section></main>;
  const topup = info.kind === "topup";
  const done = info.status === "paid" || info.status === "processing";
  if (info.status === "on_hold") return <main className="binance-pay-page"><section className="binance-pay-card"><div className="binance-pay-done" role="status"><strong>Payment received — {topup ? "recharge" : "order"} on hold</strong><p>{note.text || "Something about this payment needs a check (amount or coin). Our team will confirm or contact you shortly."}</p></div><Link className="profile-home-link" href={topup ? "/wallet" : "/profile"}>{topup ? "Go to my wallet" : "Go to my account"}</Link></section></main>;

  return <main className="binance-pay-page">
    <section className="binance-pay-card" aria-labelledby="binance-pay-title">
      <header className="binance-pay-head">
        <span className="binance-pay-logo" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3.3 14.6 6 9.5 11 7 8.5zM16.6 8l2.6 2.6-7.2 7.1-2.5-2.5zM4.8 10.7 7.4 13.2 4.8 15.8 2.2 13.2zM19.2 13.2l2.6 2.6-2.6 2.6-2.6-2.6zM12 18.8l2.6 2.6L12 24 9.4 21.4z" transform="translate(0 -1.5)" /></svg>
        </span>
        <div><span className="auth-kicker">{topup ? "WALLET RECHARGE · BINANCE PAY" : "BINANCE PAY"}</span><h1 id="binance-pay-title">Pay {info.amount} USDT</h1></div>
      </header>

      {done ? <div className="binance-pay-done" role="status">
        <strong>{info.status === "paid" ? "Payment confirmed." : "Payment confirmed. Preparing your order…"}</strong>
        <p>{topup ? <>The money is in your wallet. <Link href="/wallet">Open wallet</Link></> : "Taking you to your account, where your order will appear."}</p>
      </div> : <>
        <ol className="binance-pay-steps">
          <li>Open the <b>Binance app</b> → <b>Pay</b> → <b>Send</b>, then scan the QR or enter the Pay ID.</li>
          <li>Send exactly <b>{info.amount} USDT</b>. Paying in another coin cannot be confirmed automatically.</li>
          <li>Copy the <b>Order ID</b> from the payment receipt (Pay → History) and paste it below.</li>
        </ol>

        <div className="binance-pay-grid">
          {info.qr ? <img className="binance-pay-qr" src={info.qr} alt="Binance Pay QR code" /> : null}
          <dl className="binance-pay-details">
            <div><dt>Binance Pay ID</dt><dd><code>{info.payId}</code><button type="button" onClick={() => copy(info.payId, "id")}>{copied === "id" ? "Copied" : "Copy"}</button></dd></div>
            {info.name && <div><dt>Name</dt><dd>{info.name}</dd></div>}
            <div><dt>Amount</dt><dd><code>{info.amount} USDT</code><button type="button" onClick={() => copy(info.amount, "amount")}>{copied === "amount" ? "Copied" : "Copy"}</button></dd></div>
            {info.expiresAt && <div><dt>Pay before</dt><dd>{new Date(info.expiresAt).toLocaleString()}</dd></div>}
          </dl>
        </div>

        <form className="binance-pay-form" onSubmit={confirm}>
          <label>Binance Pay Order ID<input value={transactionId} onChange={(event) => setTransactionId(event.target.value)} required minLength={6} maxLength={64} pattern="[A-Za-z0-9_\-]{6,64}" inputMode="numeric" autoComplete="off" spellCheck={false} placeholder="e.g. 3958123456789012345" /></label>
          <button type="submit" className="auth-submit" disabled={busy}>{busy ? "Checking with Binance…" : "I have paid, confirm"}</button>
        </form>
        {note.text && <p className={`binance-pay-note${note.error ? " is-error" : ""}`} role="status">{note.text}</p>}
      </>}

      {!topup && <ul className="binance-pay-orders" aria-label="Orders in this payment">
        {info.orders.map((order) => <li key={order.id}><span>{order.productName}{order.variantName ? ` · ${order.variantName}` : ""}{order.quantity > 1 ? ` × ${order.quantity}` : ""}</span><b>${Number(order.amount).toFixed(2)}</b></li>)}
      </ul>}
      <p className="binance-pay-help">Paid but it will not confirm? Contact support with your Binance Pay Order ID and we will check it by hand.</p>
    </section>
  </main>;
}
