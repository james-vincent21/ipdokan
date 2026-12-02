// Shown while products are being fetched: three package boxes hop in turn above a shimmering label.
export function ProductsLoader({ label = "Retrieving your products", compact = false }) {
  return <div className={`products-loader${compact ? " is-compact" : ""}`} role="status" aria-live="polite">
    <div className="products-loader-stage" aria-hidden="true">
      {[0, 1, 2].map((index) => <span className="products-loader-box" key={index} style={{ "--i": index }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z" /><path d="m3.5 7.5 8.5 4.5 8.5-4.5M12 12v9" /></svg>
      </span>)}
      <span className="products-loader-shadow" />
    </div>
    <p className="products-loader-label">{label}<span className="products-loader-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></p>
  </div>;
}
