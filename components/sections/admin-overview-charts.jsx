"use client";

import { useMemo, useState } from "react";

// Overview charts, drawn in HTML/CSS so they follow the light and dark themes.

const STATUS = [
  { key: "paid", label: "Paid", icon: "✓" },
  { key: "pending", label: "Pending", icon: "◷" },
  { key: "processing", label: "Processing", icon: "↻" },
  { key: "cancelled", label: "Cancelled", icon: "✕" },
];

const money = (value, currency) => `${currency === "BDT" ? "৳" : "$"}${Number(value).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const compact = (value, currency) => `${currency === "BDT" ? "৳" : "$"}${Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`;

// A round top for the axis (1, 2, 2.5 or 5 × 10ⁿ) and four even steps up to it.
function niceTicks(max) {
  if (!(max > 0)) return [0, 1, 2, 3, 4];
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((candidate) => candidate >= rough);
  return [0, 1, 2, 3, 4].map((index) => index * step);
}

// Paid revenue per day or month as columns. Hover (or focus) a column for its figures.
export function RevenueColumns({ data, currency, daily }) {
  const [active, setActive] = useState(null);
  const chartCurrency = currency === "ALL" ? "USD" : currency;
  const ticks = niceTicks(Math.max(0, ...data.map((item) => item.revenue)));
  const top = ticks[ticks.length - 1];
  const total = data.reduce((sum, item) => sum + item.revenue, 0);
  const orders = data.reduce((sum, item) => sum + item.orders, 0);
  const best = data.reduce((winner, item) => (item.revenue > (winner?.revenue || 0) ? item : winner), null);
  // About eight labels along the bottom, whatever the number of columns.
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));
  const shown = active === null ? null : data[active];

  return <div className="viz-revenue">
    <div className="viz-revenue-summary">
      <div><span>Total in view</span><strong>{money(total, chartCurrency)}</strong></div>
      <div><span>Paid orders</span><strong>{orders.toLocaleString("en-US")}</strong></div>
      <div><span>Best {daily ? "day" : "month"}</span><strong>{best ? `${best.label} · ${compact(best.revenue, chartCurrency)}` : "—"}</strong></div>
    </div>
    <div className="viz-columns" role="img" aria-label={`Paid revenue per ${daily ? "day" : "month"}: ${data.map((item) => `${item.label} ${money(item.revenue, chartCurrency)}`).join(", ")}`} onMouseLeave={() => setActive(null)}>
      <div className="viz-y-axis" aria-hidden="true">{[...ticks].reverse().map((tick) => <span key={tick}>{compact(tick, chartCurrency)}</span>)}</div>
      <div className="viz-plot">
        <div className="viz-grid" aria-hidden="true">{ticks.map((tick) => <span key={tick} />)}</div>
        <div className="viz-bars" style={{ "--viz-count": data.length }}>
          {data.map((item, index) => <button type="button" key={`${item.label}-${index}`} className={`viz-bar${active === index ? " is-active" : ""}${active !== null && active !== index ? " is-dim" : ""}`} onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)} aria-label={`${item.label}: ${money(item.revenue, chartCurrency)}, ${item.orders} paid order${item.orders === 1 ? "" : "s"}`}>
            <span className="viz-bar-fill" style={{ height: `${top ? (item.revenue / top) * 100 : 0}%` }} />
            <span className="viz-x-label" aria-hidden="true">{index % labelEvery === 0 ? item.label : ""}</span>
          </button>)}
        </div>
        {shown && <div className="viz-tooltip" style={{ left: `${((active + 0.5) / data.length) * 100}%` }} role="status">
          <b>{shown.label}</b>
          <span><i className="viz-swatch" />Revenue <strong>{money(shown.revenue, chartCurrency)}</strong></span>
          <span>Paid orders <strong>{shown.orders}</strong></span>
        </div>}
      </div>
    </div>
    {currency === "ALL" && <p className="viz-note">USD and BDT together, BDT converted to USD at the wallet rate.</p>}
  </div>;
}

// How many orders are in each state, as bars on one baseline (largest first).
export function OrderStatusBars({ orders }) {
  const rows = useMemo(() => {
    const counts = Object.fromEntries(STATUS.map((status) => [status.key, 0]));
    for (const order of orders) if (order.status in counts) counts[order.status] += 1;
    return STATUS.map((status) => ({ ...status, count: counts[status.key] })).sort((a, b) => b.count - a.count);
  }, [orders]);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const max = Math.max(1, ...rows.map((row) => row.count));
  return <div className="viz-meter-list">
    {rows.map((row) => <div className={`viz-meter is-${row.key}`} key={row.key}>
      <div className="viz-meter-head"><span><i aria-hidden="true">{row.icon}</i>{row.label}</span><strong>{row.count.toLocaleString("en-US")}<small>{total ? ` · ${Math.round((row.count / total) * 100)}%` : ""}</small></strong></div>
      <div className="viz-meter-track"><span style={{ width: `${(row.count / max) * 100}%` }} /></div>
    </div>)}
    {!total && <p className="viz-note">No orders in this view.</p>}
  </div>;
}

// Products ranked by paid revenue in this view, in USD (BDT converted at the wallet rate).
export function TopProducts({ orders, bdtPerUsd, limit = 6 }) {
  const rows = useMemo(() => {
    const byProduct = new Map();
    for (const order of orders) {
      if (order.status !== "paid") continue;
      const amount = Number(order.amount) || 0;
      const usd = order.currency === "BDT" ? (bdtPerUsd > 0 ? amount / bdtPerUsd : 0) : amount;
      const row = byProduct.get(order.productName) || { name: order.productName || "Product", revenue: 0, units: 0 };
      row.revenue += usd;
      row.units += order.quantity || 1;
      byProduct.set(order.productName, row);
    }
    return [...byProduct.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
  }, [orders, bdtPerUsd, limit]);
  const max = Math.max(1, ...rows.map((row) => row.revenue));
  if (!rows.length) return <p className="viz-note">No paid orders in this view yet.</p>;
  return <ol className="viz-rank-list">
    {rows.map((row, index) => <li key={row.name}>
      <span className="viz-rank">{index + 1}</span>
      <div className="viz-rank-body">
        <div className="viz-meter-head"><span title={row.name}>{row.name}</span><strong>{money(row.revenue, "USD")}<small> · {row.units} sold</small></strong></div>
        <div className="viz-meter-track"><span style={{ width: `${(row.revenue / max) * 100}%` }} /></div>
      </div>
    </li>)}
  </ol>;
}
