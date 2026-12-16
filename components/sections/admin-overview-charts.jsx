"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/icons";

// Overview charts, drawn in SVG and HTML so they follow the light and dark themes.

const STATUS = [
  { key: "paid", label: "Paid", color: "#22c55e" },
  { key: "cancelled", label: "Cancelled", color: "#f43f5e" },
  { key: "pending", label: "Pending", color: "#f59e0b" },
  { key: "processing", label: "Processing", color: "#3d8ae8" },
];

const money = (value, currency) => `${currency === "BDT" ? "৳" : "$"}${Number(value).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const compact = (value, currency) => `${currency === "BDT" ? "৳" : "$"}${Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`;
const toUsd = (order, bdtPerUsd) => {
  const amount = Number(order.amount) || 0;
  return order.currency === "BDT" ? (bdtPerUsd > 0 ? amount / bdtPerUsd : 0) : amount;
};

// A round top for the axis (1, 2, 2.5 or 5 × 10ⁿ) and four even steps up to it.
function niceTicks(max) {
  if (!(max > 0)) return [0, 1, 2, 3, 4];
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((candidate) => candidate >= rough);
  return [0, 1, 2, 3, 4].map((index) => index * step);
}

// Smooth curve through the points (Catmull-Rom as cubic Béziers). Control points are kept inside
// [top, bottom] so a jump from 0 never dips below the baseline.
function smoothPath(points, top, bottom) {
  if (!points.length) return "";
  if (points.length === 1) return `M${points[0].x},${points[0].y}`;
  const clamp = (y) => Math.min(bottom, Math.max(top, y));
  let path = `M${points[0].x},${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[index - 1] || points[index];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[index + 2] || p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: clamp(p1.y + (p2.y - p0.y) / 6) };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: clamp(p2.y - (p3.y - p1.y) / 6) };
    path += ` C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return path;
}

// Orders per calendar month for the last `months` months (this month last): all orders, paid orders
// and paid revenue in USD (BDT converted at the wallet rate).
export function monthlySeries(orders, bdtPerUsd, months = 8) {
  const now = new Date();
  const buckets = Array.from({ length: months }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (months - 1 - index), 1);
    return { key: `${date.getFullYear()}-${date.getMonth()}`, label: date.toLocaleString("en", { month: "short" }), orders: 0, paid: 0, earnings: 0 };
  });
  const index = new Map(buckets.map((bucket, position) => [bucket.key, position]));
  for (const order of orders) {
    const date = new Date(order.createdAt);
    const bucket = buckets[index.get(`${date.getFullYear()}-${date.getMonth()}`)];
    if (!bucket) continue;
    bucket.orders += 1;
    if (order.status !== "paid") continue;
    bucket.paid += 1;
    bucket.earnings += toUsd(order, bdtPerUsd);
  }
  return buckets;
}

function Sparkline({ values }) {
  const width = 120;
  const height = 44;
  const max = Math.max(...values, 0);
  const points = values.map((value, index) => ({ x: values.length > 1 ? (index / (values.length - 1)) * width : width / 2, y: max > 0 ? height - 4 - (value / max) * (height - 10) : height - 4 }));
  const line = smoothPath(points, 2, height - 4);
  const gradient = `spark-${values.join("-").replace(/\./g, "_")}`;
  return <svg className="ap-spark" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity=".28" /><stop offset="100%" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
    {line && <path d={`${line} L${width},${height} L0,${height} Z`} fill={`url(#${gradient})`} />}
    {line && <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
  </svg>;
}

// Orders, paid orders and paid revenue (USD) for the last 30 days and the 30 days before, so a new
// month that has only just started is not compared with a whole one.
function rollingWindows(orders, bdtPerUsd) {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const windows = [{ orders: 0, paid: 0, earnings: 0 }, { orders: 0, paid: 0, earnings: 0 }];
  for (const order of orders) {
    const age = now - new Date(order.createdAt).getTime();
    const window = age < 30 * day ? windows[0] : age < 60 * day ? windows[1] : null;
    if (!window) continue;
    window.orders += 1;
    if (order.status !== "paid") continue;
    window.paid += 1;
    window.earnings += toUsd(order, bdtPerUsd);
  }
  return { current: windows[0], previous: windows[1] };
}

// Change over the last 30 days against the 30 days before, in percent (hidden with nothing to compare).
function Trend({ windows, field }) {
  const current = windows.current[field];
  const previous = windows.previous[field];
  if (!previous) return null;
  const change = ((current - previous) / previous) * 100;
  const up = change >= 0;
  return <span className={`ap-trend${up ? " is-up" : " is-down"}`} title="Last 30 days compared with the 30 days before">{up ? "↑" : "↓"} {Math.abs(change).toFixed(1)}%</span>;
}

// The four headline figures, each with its last eight months as a sparkline.
export function KpiCards({ orders, summary, bdtPerUsd }) {
  const series = useMemo(() => monthlySeries(orders, bdtPerUsd), [orders, bdtPerUsd]);
  const windows = useMemo(() => rollingWindows(orders, bdtPerUsd), [orders, bdtPerUsd]);
  const amount = (value) => value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const totalUsd = bdtPerUsd ? summary.revenue.USD + summary.revenue.BDT / bdtPerUsd : summary.revenue.USD;
  const paidOrders = orders.filter((order) => order.status === "paid").length;
  const best = series.reduce((winner, month) => (month.earnings > (winner?.earnings || 0) ? month : winner), null);
  const cards = [
    { key: "earnings", label: "Total earnings", hint: "(USD + BDT)", value: `$${amount(totalUsd)}`, note: `$${amount(summary.revenue.USD)} · ৳${amount(summary.revenue.BDT)}`, icon: "wallet", tone: "blue", field: "earnings" },
    { key: "orders", label: "Total orders", value: summary.orders.toLocaleString("en-US"), note: `${summary.pending} pending`, icon: "package", tone: "indigo", field: "orders" },
    { key: "paid", label: "Paid orders", value: paidOrders.toLocaleString("en-US"), note: `${summary.paidUnits.toLocaleString("en-US")} units sold`, icon: "cart", tone: "teal", field: "paid" },
    { key: "best", label: "Best month", value: best ? `${best.label} · ${money(Math.round(best.earnings), "USD")}` : "—", note: "Highest paid revenue, last 8 months", icon: "star", tone: "amber", field: "earnings", noTrend: true },
  ];
  return <section className="ap-kpis" aria-label="Key figures">
    {cards.map((card) => <article className={`ap-kpi is-${card.tone}`} key={card.key}>
      <span className="ap-kpi-icon"><Icon name={card.icon} /></span>
      <div className="ap-kpi-body">
        <span className="ap-kpi-label">{card.label}{card.hint && <small> {card.hint}</small>}</span>
        <strong>{card.value}</strong>
        <span className="ap-kpi-foot">{!card.noTrend && <Trend windows={windows} field={card.field} />}<small>{card.note}</small></span>
      </div>
      <Sparkline values={series.map((month) => Math.round(month[card.field] * 100) / 100)} />
    </article>)}
  </section>;
}

// Paid revenue per day or month as a smooth area. Hover (or focus) a point for its figures; the best
// point is labelled while nothing is hovered.
export function RevenueArea({ data, currency, daily }) {
  const [active, setActive] = useState(null);
  const chartCurrency = currency === "ALL" ? "USD" : currency;
  const ticks = niceTicks(Math.max(0, ...data.map((item) => item.revenue)));
  const top = ticks[ticks.length - 1];
  const total = data.reduce((sum, item) => sum + item.revenue, 0);
  const orders = data.reduce((sum, item) => sum + item.orders, 0);
  const bestIndex = data.reduce((winner, item, index) => (item.revenue > (data[winner]?.revenue || 0) ? index : winner), -1);
  const best = data[bestIndex];
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));
  const width = 1000;
  const height = 300;
  const xOf = (index) => (data.length > 1 ? (index / (data.length - 1)) * width : width / 2);
  const yOf = (value) => (top ? height - (value / top) * height : height);
  const points = data.map((item, index) => ({ x: xOf(index), y: yOf(item.revenue) }));
  const line = smoothPath(points, 0, height);
  const shownIndex = active ?? (best?.revenue > 0 ? bestIndex : null);
  const shown = shownIndex === null ? null : data[shownIndex];
  const percentX = (index) => (xOf(index) / width) * 100;
  const percentY = (value) => (yOf(value) / height) * 100;

  function pick(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const fraction = (event.clientX - box.left) / box.width;
    setActive(Math.max(0, Math.min(data.length - 1, Math.round(fraction * (data.length - 1)))));
  }

  return <div className="ap-revenue">
    <div className="ap-revenue-summary">
      <div><span>Total in view</span><strong>{money(total, chartCurrency)}</strong></div>
      <div><span>Paid orders</span><strong>{orders.toLocaleString("en-US")}</strong></div>
      <div><span>Best {daily ? "day" : "month"}</span><strong>{best?.revenue > 0 ? `${best.label} · ${compact(best.revenue, chartCurrency)}` : "—"}</strong></div>
    </div>
    <div className="ap-area" role="img" aria-label={`Paid revenue per ${daily ? "day" : "month"}: ${data.map((item) => `${item.label} ${money(item.revenue, chartCurrency)}`).join(", ")}`}>
      <div className="ap-area-y" aria-hidden="true">{[...ticks].reverse().map((tick) => <span key={tick}>{compact(tick, chartCurrency)}</span>)}</div>
      <div className="ap-area-main">
        <div className="ap-area-plot" onPointerMove={pick} onPointerLeave={() => setActive(null)}>
          <div className="ap-area-grid" aria-hidden="true">{ticks.map((tick) => <span key={tick} />)}</div>
          <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id="ap-area-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity=".26" /><stop offset="100%" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
            {line && <path d={`${line} L${points[points.length - 1].x},${height} L${points[0].x},${height} Z`} fill="url(#ap-area-fill)" />}
            {line && <path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
          </svg>
          {shown && <span className="ap-area-guide" style={{ left: `${percentX(shownIndex)}%` }} aria-hidden="true" />}
          {data.map((item, index) => <button type="button" key={`${item.label}-${index}`} className={`ap-area-dot${shownIndex === index ? " is-active" : ""}${data.length > 24 && shownIndex !== index ? " is-small" : ""}`}
            style={{ left: `${percentX(index)}%`, top: `${percentY(item.revenue)}%` }} onFocus={() => setActive(index)} onBlur={() => setActive(null)}
            aria-label={`${item.label}: ${money(item.revenue, chartCurrency)}, ${item.orders} paid order${item.orders === 1 ? "" : "s"}`} />)}
          {shown && <div className={`ap-area-bubble${percentX(shownIndex) > 85 ? " is-left" : percentX(shownIndex) < 15 ? " is-right" : ""}`} style={{ left: `${percentX(shownIndex)}%`, top: `${percentY(shown.revenue)}%` }} role="status">
            <strong>{money(shown.revenue, chartCurrency)}</strong><span>{shown.label} · {shown.orders} paid</span>
          </div>}
        </div>
        <div className="ap-area-x" aria-hidden="true">{data.map((item, index) => <span key={`${item.label}-${index}`} style={{ left: `${percentX(index)}%` }}>{index % labelEvery === 0 || index === data.length - 1 ? item.label : ""}</span>)}</div>
      </div>
    </div>
    {currency === "ALL" && <p className="viz-note">USD and BDT together, BDT converted to USD at the wallet rate.</p>}
  </div>;
}

// How many orders are in each state, as a donut with the total in the middle.
export function OrderStatusDonut({ orders }) {
  const rows = useMemo(() => {
    const counts = Object.fromEntries(STATUS.map((status) => [status.key, 0]));
    for (const order of orders) if (order.status in counts) counts[order.status] += 1;
    return STATUS.map((status) => ({ ...status, count: counts[status.key] }));
  }, [orders]);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  // Circumference 100, so dash lengths are percentages. A small gap separates the slices.
  const filled = rows.filter((row) => row.count);
  const gap = filled.length > 1 ? 1.2 : 0;
  const slices = filled.map((row, index) => {
    const share = (row.count / total) * 100;
    const before = filled.slice(0, index).reduce((sum, item) => sum + (item.count / total) * 100, 0);
    const length = Math.max(0, share - gap);
    return { ...row, dash: `${length} ${100 - length}`, offset: 25 - before };
  });
  return <div className="ap-donut">
    <div className="ap-donut-ring">
      <svg viewBox="0 0 42 42" role="img" aria-label={rows.map((row) => `${row.label} ${row.count}`).join(", ")}>
        <circle className="ap-donut-track" cx="21" cy="21" r="15.915" />
        {slices.map((slice) => <circle key={slice.key} cx="21" cy="21" r="15.915" fill="none" stroke={slice.color} strokeWidth="5.4" strokeDasharray={slice.dash} strokeDashoffset={slice.offset} strokeLinecap="butt" />)}
      </svg>
      <span className="ap-donut-total"><strong>{total.toLocaleString("en-US")}</strong><small>Total</small></span>
    </div>
    <ul className="ap-donut-legend">
      {rows.map((row) => <li key={row.key}><i style={{ background: row.color }} aria-hidden="true" /><span>{row.label}</span><strong>{row.count.toLocaleString("en-US")}</strong><small>{total ? Math.round((row.count / total) * 100) : 0}%</small></li>)}
    </ul>
  </div>;
}

// Products ranked by paid revenue in this view, in USD (BDT converted at the wallet rate).
export function TopProducts({ orders, bdtPerUsd, limit = 5 }) {
  const rows = useMemo(() => {
    const byProduct = new Map();
    for (const order of orders) {
      if (order.status !== "paid") continue;
      const row = byProduct.get(order.productName) || { name: order.productName || "Product", revenue: 0, units: 0 };
      row.revenue += toUsd(order, bdtPerUsd);
      row.units += order.quantity || 1;
      byProduct.set(order.productName, row);
    }
    return [...byProduct.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
  }, [orders, bdtPerUsd, limit]);
  const max = Math.max(1, ...rows.map((row) => row.revenue));
  if (!rows.length) return <p className="viz-note">No paid orders in this view yet.</p>;
  return <ol className="ap-rank-list">
    {rows.map((row, index) => <li key={row.name}>
      <span className="ap-rank">{index + 1}</span>
      <div className="ap-rank-body">
        <div className="ap-rank-head"><span title={row.name}>{row.name}</span><strong>{money(row.revenue, "USD")}<small> · {row.units} sold</small></strong></div>
        <div className="ap-rank-track"><span style={{ width: `${(row.revenue / max) * 100}%` }} /></div>
      </div>
    </li>)}
  </ol>;
}
