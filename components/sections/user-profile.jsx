"use client";

import { TwoFactorCard } from "@/components/ui/two-factor";
import Link from "next/link";
import { useEffect, useState } from "react";
import { downloadInvoicePdf } from "@/lib/invoice-download";
import { PurchaseReviewPopup } from "./purchase-review-popup";
import { ProxySettingsCard, protocolLabels } from "./proxy-settings";
import { readCart, writeCart } from "@/lib/cart-store";
import { toast } from "@/lib/toast";
import { PROXY_STATUS_KEY } from "@/lib/notifications";

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
async function patchOrder(order, path, body) {
  const response = await fetch(`${apiUrl}/api/orders/${order.id}/${path}`, {
    method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Could not update the proxy.");
  return result;
}

// Monthly = renewable proxies from MyProxyApi (ISP, residential, datacenter); IP = panel packs sold per IP
// ("5 IP"); GB = data plans (codes for 1 GB, 10 GB…).
const IP_NAME = /\b\d*\s*IPs?\b/i;
const orderKind = (order) => (order.isProxyOrder ? "monthly" : IP_NAME.test(order.variantName || "") || IP_NAME.test(order.productName || "") ? "ip" : "gb");
const VIEWS = {
  monthly: { tab: "Monthly", label: "Monthly proxies", hint: "ISP, residential and datacenter proxies: renew, switch HTTPS / SOCKS5 and change the login.", buy: "Buy monthly proxy", href: "/proxies" },
  gb: { tab: "GB", label: "GB proxies", hint: "Data plans: buy GB, see your codes and invoices.", buy: "Buy GB", href: "/catalog" },
  ip: { tab: "IP", label: "IP proxies", hint: "Panel packs sold per IP: see your codes and invoices.", buy: "Buy IP pack", href: "/catalog" },
};
const isPreparing = (order) => order.isProxyOrder && (order.status === "processing" || (order.status === "paid" && order.deliveryPending));

export function UserProfile() {
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [copiedCode, setCopiedCode] = useState("");
  const [now] = useState(() => Date.now());
  const [chosenView, setChosenView] = useState(null);

  async function copyCode(code) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode((current) => (current === code ? "" : current)), 1800);
    } catch { setMessage("Copy failed. Select the code and copy it manually."); }
  }

  useEffect(() => {
    let active = true;
    let retryTimer;
    const searchParams = new URLSearchParams(window.location.search);
    const targetOrderIds = searchParams.get("orderIds")?.split(",").filter(Boolean) || [];
    const returnedFrom = ["zinipay", "cryptomus"].includes(searchParams.get("payment")) ? searchParams.get("payment") : "";
    // Proxy orders still being prepared at the last check: a toast at the top says so, and says when they arrive.
    let preparing = null;
    function announce(nextOrders) {
      const waiting = nextOrders.filter(isPreparing);
      const ids = new Set(waiting.map((order) => String(order.id)));
      const ready = preparing ? nextOrders.filter((order) => preparing.has(String(order.id)) && !ids.has(String(order.id)) && order.status === "paid" && !order.deliveryPending) : [];
      if (ready.length) toast.success(`${ready.map((order) => order.productName).join(", ")}: your IPs are delivered. Copy them below or open Proxy settings.`, { title: "Your proxy is ready", key: waiting.length ? "" : PROXY_STATUS_KEY });
      if (waiting.length && (!preparing || [...ids].some((id) => !preparing.has(id)))) {
        toast.loading(`${waiting.map((order) => order.productName).join(", ")}: payment received. Your IPs will arrive within 3–5 minutes. This page updates by itself.`, { title: waiting.length === 1 ? "Preparing your proxy…" : `Preparing your ${waiting.length} proxy orders…`, key: PROXY_STATUS_KEY, duration: 0 });
      }
      preparing = ids;
    }
    async function loadOrders(attempt = 0) {
      try {
        // Ask the server to verify the payment with the gateway directly, in case its webhook has not arrived yet.
        if (returnedFrom && targetOrderIds.length && attempt < 30 && attempt % 3 === 0) {
          await fetch(`${apiUrl}/api/payments/${returnedFrom}/confirm`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderIds: targetOrderIds }) }).catch(() => {});
        }
        const orderResponse = await fetch(`${apiUrl}/api/orders`, { credentials: "include", cache: "no-store" });
        if (!orderResponse.ok) return;
        const orderResult = await orderResponse.json();
        const nextOrders = orderResult.orders || [];
        if (!active) return;
        setOrders(nextOrders);
        announce(nextOrders);
        const targetOrders = nextOrders.filter((order) => targetOrderIds.includes(String(order.id)));
        const paymentDelivered = targetOrderIds.length > 0 && targetOrders.length === targetOrderIds.length && targetOrders.every((order) => order.status === "paid");
        // Proxy orders: the provider can need a few minutes after payment, so keep checking until the IPs appear.
        const waitingForProxies = nextOrders.some(isPreparing);
        if (targetOrderIds.length && !paymentDelivered && attempt < 30) retryTimer = window.setTimeout(() => loadOrders(attempt + 1), 1000);
        else if (waitingForProxies && attempt < 120) retryTimer = window.setTimeout(() => loadOrders(attempt + 1), 5000);
      } catch { /* Keep the profile visible if order history is temporarily unavailable. */ }
    }
    fetch(`${apiUrl}/api/profile`, { credentials: "include" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load your profile.");
        const adminResponse = await fetch(`${apiUrl}/api/admin/access`, { credentials: "include" });
        if (adminResponse.ok) {
          window.location.replace("/admin");
          return;
        }
        if (!active) return;
        setUser(result.user);
        setStatus("ready");
        loadOrders();
        fetch(`${apiUrl}/api/wallet`, { credentials: "include", cache: "no-store" }).then((walletResponse) => walletResponse.ok ? walletResponse.json() : null).then((walletResult) => { if (active && walletResult) setWallet(walletResult); }).catch(() => {});
      })
      .catch((error) => { if (active) { setMessage(error.message); setStatus("error"); } });
    return () => { active = false; window.clearTimeout(retryTimer); };
  }, []);

  const codesOf = (order) => (order.deliveredCodes?.length ? order.deliveredCodes : order.deliveredCode ? [order.deliveredCode] : []);
  const paidOrders = orders.filter((order) => order.status === "paid");
  const stats = [
    ["Orders", orders.length],
    ["Completed", paidOrders.length],
    ["Codes received", paidOrders.reduce((sum, order) => sum + codesOf(order).length, 0)],
  ];
  const kindCount = (kind) => orders.filter((order) => orderKind(order) === kind).length;
  // Until the customer picks one, open the kind of their latest order (Monthly when they have none).
  const view = chosenView || (orders.length ? orderKind(orders[0]) : "monthly");
  const viewOrders = orders.filter((order) => orderKind(order) === view);
  const proxyOrders = view !== "monthly" ? [] : orders.filter((order) => order.isProxyOrder && order.status === "paid" && !order.deliveryPending && !order.renewOf);
  const isExpired = (order) => { const time = Date.parse(String(order.expiresAt || "").replace(" ", "T")); return Number.isFinite(time) && time <= now; };
  const renewalInProgress = (order) => orders.some((item) => String(item.renewOf || "") === String(order.id) && item.status === "processing");
  function renewOrder(order) {
    const currency = order.currency === "BDT" ? "BDT" : "USD";
    const line = { productId: String(order.productId), variantId: String(order.variantId || ""), renewOrderId: String(order.id), quantity: order.renewCount || 1 };
    const cart = readCart().filter((item) => item.renewOrderId !== line.renewOrderId);
    try {
      writeCart([...cart, { ...line, name: `Renew: ${order.productName}`, variantName: order.variantName || "", codeNumber: order.invoiceId || "", imageUrl: "", price: order.renewPrice?.[currency] || 0, currency, available: line.quantity }]);
    } catch { setMessage("Your browser blocked the cart. Allow site storage and try again."); return; }
    window.location.assign("/checkout");
  }
  const updateOrder = (id, fields) => setOrders((current) => current.map((item) => item.id === id ? { ...item, ...fields, deliveredCode: fields.deliveredCodes?.[0] || item.deliveredCode } : item));
  const statusLabel = (order) => order.onHold ? "On hold — under review" : order.status === "pending" ? "Awaiting payment" : order.status === "processing" ? "Processing" : order.status === "cancelled" ? "Cancelled" : "Paid";

  return (
    <main className="profile-page">
      {status === "ready" && <PurchaseReviewPopup orders={orders} />}
      <div className="profile-shell">
        {status === "loading" && <section className="profile-card profile-state" aria-busy="true"><span className="profile-spinner" aria-hidden="true" /><p className="profile-message">Loading your profile…</p></section>}
        {status === "error" && <section className="profile-card profile-state"><p className="profile-message" role="status">{message}</p><Link className="profile-home-link" href="/">Return to sign in</Link></section>}
        {status === "ready" && <>
          <section className="profile-card profile-hero" aria-labelledby="profile-title">
            <div className="profile-identity">
              {user.image ? <img src={user.image} alt="" referrerPolicy="no-referrer" /> : <span aria-hidden="true">{(user.name || user.email || "U").slice(0, 1).toUpperCase()}</span>}
              <div>
                <span className="auth-kicker">MY ACCOUNT</span>
                <h1 id="profile-title">{user.name || "Your profile"}</h1>
                <p>{user.email}</p>
              </div>
            </div>
            <dl className="profile-stats">{stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          </section>

          {wallet && <section className="profile-card profile-wallet-card" aria-label="Wallet balance">
            <div><span className="auth-kicker">WALLET BALANCE</span><strong>${Number(wallet.balanceUsd).toFixed(2)}</strong><small>≈ ৳{Number(wallet.balanceBdt).toLocaleString("en-US", { maximumFractionDigits: 2 })}</small></div>
            <a className="auth-submit profile-wallet-link" href="/wallet">Recharge / history</a>
          </section>}

          <TwoFactorCard />

          {message && <p className="profile-notice" role="status">{message}</p>}

          <section className="profile-card profile-kind-switch" aria-label="Proxy type">
            <div className="profile-kind-tabs" role="tablist">{Object.entries(VIEWS).map(([key, item]) => <button key={key} type="button" role="tab" aria-selected={view === key} className={view === key ? "is-active" : ""} onClick={() => setChosenView(key)}>{item.tab}<small>{kindCount(key)}</small></button>)}</div>
            <div className="profile-kind-info">
              <strong>{VIEWS[view].label}</strong><p>{VIEWS[view].hint}</p>
              <div className="profile-kind-actions">
                <a className="auth-submit profile-kind-buy" href={VIEWS[view].href}>{VIEWS[view].buy}</a>
                {view === "monthly" && proxyOrders.length > 0 && <a className="profile-kind-link" href="#proxy-settings">Renew · HTTPS / SOCKS5 · Login ↓</a>}
              </div>
            </div>
          </section>

          {view === "monthly" && proxyOrders.length === 0 && <section className="profile-card profile-proxy-settings"><header className="profile-section-head"><h2>Proxy settings</h2></header><p className="profile-proxy-settings-intro">Once you buy a monthly proxy, you can renew it, switch between HTTP/HTTPS and SOCKS5 and change its username and password here.</p></section>}

          {proxyOrders.length > 0 && <section id="proxy-settings" className="profile-card profile-proxy-settings" aria-labelledby="profile-proxy-settings-title">
            <header className="profile-section-head"><h2 id="profile-proxy-settings-title">Proxy settings</h2><span>{proxyOrders.length} proxy order{proxyOrders.length === 1 ? "" : "s"}</span></header>
            <p className="profile-proxy-settings-intro">Switch between HTTP/HTTPS and SOCKS5, or set a new username and password for your proxies.</p>
            <div className="proxy-settings-list">{proxyOrders.map((order) => <ProxySettingsCard
              key={order.id}
              title={`${order.productName}${order.variantName ? ` · ${order.variantName}` : ""}`}
              subtitle={`Invoice ${order.invoiceId || `IPD-${String(order.id).toUpperCase()}`}${order.paidAt ? ` · Paid ${new Date(order.paidAt).toLocaleDateString()}` : ""}`}
              protocol={order.proxyProtocol || "http"}
              codes={codesOf(order)}
              send={(path, body) => patchOrder(order, path, body)}
              onChanged={(fields) => updateOrder(order.id, fields)}
              expiresAt={order.expiresAt}
              renew={isExpired(order) ? { label: "Renew", disabled: true, note: "Expired. Contact support to get it back." } : order.renewPrice && (order.renewPrice[order.currency === "BDT" ? "BDT" : "USD"] > 0)
                ? { label: renewalInProgress(order) ? "Renewing…" : "Renew", disabled: renewalInProgress(order), onClick: () => renewOrder(order), note: `${order.currency === "BDT" ? "৳" : "$"}${Number(order.renewPrice[order.currency === "BDT" ? "BDT" : "USD"] * (order.renewCount || 1)).toFixed(order.currency === "BDT" ? 0 : 2)} + fee · same IPs and login` }
                : { label: "Renew", disabled: true, note: "Renewal price not set. Contact support." }}
            />)}</div>
          </section>}

          <section className="profile-card profile-orders" aria-labelledby="profile-orders-title">
            <header className="profile-section-head"><h2 id="profile-orders-title">{VIEWS[view].tab} purchase history</h2>{viewOrders.length > 0 && <span>{viewOrders.length} order{viewOrders.length === 1 ? "" : "s"}</span>}</header>
            {viewOrders.length ? <div className="profile-order-list">{viewOrders.map((order) => {
              const codes = codesOf(order);
              return <article className={`profile-order is-${order.status}`} key={order.id}>
                <header className="profile-order-head">
                  <div>
                    <strong>{order.productName}{order.variantName ? <em> · {order.variantName}</em> : null}</strong>
                    <span>{new Date(order.createdAt).toLocaleString()}{order.quantity > 1 ? ` · Qty ${order.quantity}` : ""}</span>
                  </div>
                  <span className={`order-status order-status-${order.status}`}>{statusLabel(order)}</span>
                </header>
                <div className="profile-order-meta">
                  <span>Invoice <b>{order.invoiceId || `IPD-${String(order.id).toUpperCase()}`}</b></span>
                  {order.amount !== undefined && <span>Total <b>{order.currency} {Number(order.amount).toFixed(2)}</b></span>}
                  {order.discount > 0 && <span>Coupon <b>{order.couponCode} · −{order.currency} {Number(order.discount).toFixed(2)}</b></span>}
                </div>
                {codes.length > 0 && <div className="profile-codes">
                  <span className="profile-codes-label">{order.isProxyOrder ? (codes.length === 1 ? "Your proxy" : `Your ${codes.length} proxies`) : codes.length === 1 ? "Your code" : `Your ${codes.length} codes`}</span>
                  {codes.map((code) => <div className="profile-code" key={code}><code>{code}</code><button type="button" onClick={() => copyCode(code)} aria-label={`Copy code ${code}`}>{copiedCode === code ? "Copied" : "Copy"}</button></div>)}
                </div>}
                {order.onHold && <p className="profile-order-hint profile-order-wait">Your payment is being reviewed by our team. Your order will be delivered or you will be contacted shortly.</p>}
                {order.status === "pending" && !order.onHold && <p className="profile-order-hint">{order.isProxyOrder ? "After payment is confirmed, your proxy is prepared automatically and arrives within 3–5 minutes." : "Your codes will appear here as soon as payment is confirmed."}</p>}
                {order.isProxyOrder && order.status === "processing" && <p className="profile-order-hint profile-order-wait">Payment received. Your proxy is being prepared. Please be patient, it will arrive within 3–5 minutes. This page updates by itself.</p>}
                {order.isProxyOrder && order.status === "paid" && order.deliveryPending && <p className="profile-order-hint profile-order-wait">Payment received. Your proxy is being prepared. Please be patient, it will arrive within 3–5 minutes. This page updates by itself.</p>}
                {order.isProxyOrder && order.status === "paid" && !order.deliveryPending && <p className="profile-order-hint">Protocol: {protocolLabels[order.proxyProtocol] || "HTTP/HTTPS"}. Format: IP:port:username:password. The IP address you ordered from is also whitelisted, so it can connect without a password.</p>}
                {order.isProxyOrder && order.status === "paid" && !order.deliveryPending && <a className="profile-proxy-settings-link" href="#proxy-settings">Change protocol or username/password in Proxy settings ↑</a>}
                {order.status === "paid" && <footer><button type="button" className="invoice-download" onClick={() => { if (!downloadInvoicePdf(order, user)) setMessage("Allow pop-ups to download your invoice as a PDF."); }}>Download invoice PDF</button></footer>}
              </article>;
            })}</div> : <div className="profile-empty-orders"><strong>No {VIEWS[view].tab} purchases yet</strong><p>{view === "monthly" ? "Monthly proxies you buy show up here with their login, renewal and protocol settings." : view === "ip" ? "IP packs you buy show up here with their codes and invoices." : "GB plans you buy show up here with their codes and invoices."}</p><Link className="profile-home-link" href={VIEWS[view].href}>{VIEWS[view].buy}</Link></div>}
          </section>
        </>}
      </div>
    </main>
  );
}
