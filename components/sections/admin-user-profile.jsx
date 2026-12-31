"use client";

import { useEffect, useState } from "react";
import { toast } from "@/lib/toast";
import { PAYMENT_METHOD_LABEL } from "./admin-topups";
import { Pagination, paginate } from "./admin-pagination";

const ORDERS_PER_PAGE = 10;

// Admin: a customer's profile, opened by clicking a user in the Users list.
// Shows the account, wallet balance, whether they are a repeat customer, how much they have spent
// (in taka, with USD orders converted at the wallet rate), what they buy most, and every order.
// Data: GET /api/admin/users/:id/profile.

const taka = (amount) => `৳${Number(amount || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const money = (amount, currency) => (currency === "BDT" ? taka(amount) : `$${Number(amount || 0).toFixed(2)}`);
const date = (value) => (value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");
const dateTime = (value) => (value ? new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const STATUS_LABEL = { paid: "Paid", pending: "Pending", processing: "Processing", cancelled: "Cancelled" };

export function AdminUserProfile({ api, userId, onClose, onActivity, onCredit }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let live = true;
    api(`/admin/users/${encodeURIComponent(userId)}/profile`)
      .then((result) => { if (live) setData(result); })
      .catch((requestError) => { if (live) setError(requestError.message); });
    return () => { live = false; };
  }, [api, userId]);

  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", closeOnEscape); document.body.style.overflow = ""; };
  }, [onClose]);

  const user = data?.user;
  async function resetTwoFactor() {
    if (!window.confirm(`Reset Google Authenticator for ${user.email}?\n\nDo this only after you are sure the person asking owns this account.`)) return;
    try { await api(`/admin/users/${user.id}/two-factor-reset`, { method: "POST" }); setData((current) => ({ ...current, user: { ...current.user, twoFactor: false } })); toast.success("Google Authenticator was reset."); }
    catch (requestError) { toast.error(requestError.message); }
  }
  const summary = data?.summary;
  const orders = (data?.orders || []).filter((order) => filter === "all" || (filter === "paid" ? order.status === "paid" : order.status !== "paid"));
  const ordersShown = paginate(orders, page, ORDERS_PER_PAGE);
  const customerType = !summary ? null : summary.repeatCustomer
    ? { label: `Repeat customer · ${summary.purchases} purchases`, className: "is-repeat" }
    : summary.purchases === 1 ? { label: "First-time customer · 1 purchase", className: "is-first" } : { label: "No purchases yet", className: "is-none" };

  return (
    <div className="admin-profile-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="admin-profile" role="dialog" aria-modal="true" aria-labelledby="admin-profile-title">
        <button type="button" className="admin-profile-close" aria-label="Close profile" onClick={onClose}>×</button>
        {error ? <p className="admin-profile-error">{error}</p> : null}
        {!error && !data ? <p className="admin-profile-loading">Loading profile…</p> : null}

        {user ? <>
          <header className="admin-profile-head">
            <span className="admin-profile-avatar">{user.image ? <img src={user.image} alt="" /> : (user.name || user.email || "?").charAt(0).toUpperCase()}</span>
            <div>
              <h2 id="admin-profile-title">{user.name || "No name"}</h2>
              <p>{user.email}</p>
              <div className="admin-profile-tags">
                {customerType ? <span className={`admin-profile-tag ${customerType.className}`}>{customerType.label}</span> : null}
                {user.isAdmin ? <span className="admin-profile-tag is-admin">Admin</span> : null}
                {user.banned ? <span className="admin-profile-tag is-banned" title={user.banReason || undefined}>Banned</span> : null}
                <span className={`admin-profile-tag ${user.emailVerified ? "is-verified" : "is-unverified"}`}>{user.emailVerified ? "Email verified" : "Not verified"}</span>
              </div>
            </div>
          </header>

          <dl className="admin-profile-details">
            <div><dt>Phone</dt><dd>{user.phone || "—"}</dd></div>
            <div><dt>Joined</dt><dd>{date(user.createdAt)}</dd></div>
            <div><dt>Wallet balance</dt><dd>${user.walletBalanceUsd.toFixed(2)}</dd></div>
            <div><dt>User id</dt><dd><code>{user.id}</code></dd></div>
            <div><dt>Google Authenticator</dt><dd>{user.twoFactor ? <button type="button" className="admin-secondary" onClick={resetTwoFactor}>Reset</button> : "Not connected"}</dd></div>
          </dl>

          <div className="admin-profile-stats">
            <article className="is-main">
              <span>Total spent</span>
              <strong>{taka(summary.totalBdt)}</strong>
              <small>{Object.entries(summary.totals).map(([currency, total]) => money(total, currency)).join(" + ") || "Nothing paid yet"}{summary.totals.USD ? ` · $1 = ৳${summary.bdtPerUsd}` : ""}</small>
            </article>
            <article><span>Purchases</span><strong>{summary.purchases}</strong><small>{summary.paidOrders} paid {summary.paidOrders === 1 ? "item" : "items"}</small></article>
            <article><span>First purchase</span><strong className="is-date">{date(summary.firstPurchaseAt)}</strong><small>Last: {date(summary.lastPurchaseAt)}</small></article>
            <article><span>Not completed</span><strong>{summary.pending + summary.cancelled}</strong><small>{summary.pending} pending · {summary.cancelled} cancelled{summary.onHold ? ` · ${summary.onHold} on hold` : ""}</small></article>
          </div>

          {summary.products.length ? <section className="admin-profile-section">
            <h3>What they buy</h3>
            <ul className="admin-profile-products">
              {summary.products.map((product) => <li key={product.productId}>
                <strong>{product.productName}</strong>
                <span>{product.times > 1 ? <b className="admin-profile-again">Bought {product.times} times</b> : "Bought once"} · {product.quantity} {product.quantity === 1 ? "unit" : "units"}</span>
                <span className="admin-profile-amount">{taka(product.totalBdt)}<small>Last {date(product.lastAt)}</small></span>
              </li>)}
            </ul>
          </section> : null}

          <section className="admin-profile-section">
            <div className="admin-profile-section-head">
              <h3>Orders <small>({data.orders.length})</small></h3>
              <div className="admin-profile-filter" role="tablist" aria-label="Filter orders">
                {[["all", "All"], ["paid", "Paid"], ["other", "Not paid"]].map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={filter === key} className={filter === key ? "is-active" : ""} onClick={() => { setFilter(key); setPage(1); }}>{label}</button>)}
              </div>
            </div>
            {orders.length ? <div className="admin-table-scroll"><table className="admin-table admin-profile-orders">
              <thead><tr><th>Product</th><th>Amount</th><th>Status</th><th>Payment</th><th>Date</th></tr></thead>
              <tbody>{ordersShown.rows.map((order) => <tr key={order.id}>
                <td><strong>{order.productName}{order.variantName ? ` — ${order.variantName}` : ""}</strong> × {order.quantity}{order.renewal ? <span className="admin-profile-renewal">Renewal</span> : null}<small>{order.invoiceId}</small></td>
                <td>{money(order.amount, order.currency)}{order.couponCode ? <small>Coupon {order.couponCode} (−{money(order.discount, order.currency)})</small> : null}</td>
                <td><span className={`admin-profile-status is-${order.status}`}>{STATUS_LABEL[order.status] || order.status}</span>{order.onHold ? <small>On hold</small> : null}</td>
                <td>{PAYMENT_METHOD_LABEL[order.paymentMethod] || order.paymentMethod || "—"}</td>
                <td>{dateTime(order.paidAt || order.createdAt)}<small>{order.paidAt ? "Paid" : "Ordered"}</small></td>
              </tr>)}</tbody>
            </table><Pagination page={ordersShown.current} pages={ordersShown.pages} total={orders.length} perPage={ORDERS_PER_PAGE} label="Customer orders pages" onPage={setPage} /></div> : <p className="admin-profile-empty">{data.orders.length ? "No orders in this filter." : "This customer has not ordered anything yet."}</p>}
          </section>

          <footer className="admin-profile-actions">
            {onActivity ? <button type="button" className="admin-secondary" onClick={() => onActivity(user)}>View activity</button> : null}
            {onCredit && user.emailVerified ? <button type="button" className="admin-secondary" onClick={() => onCredit(user)}>Credit wallet</button> : null}
            <button type="button" className="admin-secondary" onClick={onClose}>Close</button>
          </footer>
        </> : null}
      </section>
    </div>
  );
}
