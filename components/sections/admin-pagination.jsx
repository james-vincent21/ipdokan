"use client";

const PAGE_BUTTONS = 10;

// Page numbers to show: at most PAGE_BUTTONS, in a window that moves with the current page.
function pageWindow(page, pages) {
  const first = Math.max(1, Math.min(page - Math.floor(PAGE_BUTTONS / 2), pages - PAGE_BUTTONS + 1));
  return Array.from({ length: Math.min(PAGE_BUTTONS, pages) }, (_, index) => first + index);
}

// The rows for one page of a list, and the page number clamped to the pages there are.
export function paginate(items, page, perPage) {
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(Math.max(1, page), pages);
  return { pages, current, rows: items.slice((current - 1) * perPage, current * perPage) };
}

// "Showing 21–40 of 95" with first / previous / numbered / next / last buttons. Hidden for one page.
export function Pagination({ page, pages, total, perPage, onPage, label = "Pages" }) {
  if (pages <= 1) return null;
  const from = (page - 1) * perPage + 1;
  const to = Math.min(total, page * perPage);
  const jump = (next) => onPage(Math.max(1, Math.min(pages, next)));
  return <nav className="admin-pagination" aria-label={label}>
    <span className="admin-pagination-info">Showing <b>{from}–{to}</b> of <b>{total}</b></span>
    <div className="admin-pagination-pages">
      <button type="button" onClick={() => jump(1)} disabled={page === 1} aria-label="First page">«</button>
      <button type="button" onClick={() => jump(page - 1)} disabled={page === 1} aria-label="Previous page">‹</button>
      {pageWindow(page, pages).map((number) => <button type="button" key={number} className={number === page ? "is-current" : ""} aria-current={number === page ? "page" : undefined} onClick={() => jump(number)}>{number}</button>)}
      <button type="button" onClick={() => jump(page + 1)} disabled={page === pages} aria-label="Next page">›</button>
      <button type="button" onClick={() => jump(pages)} disabled={page === pages} aria-label="Last page">»</button>
    </div>
  </nav>;
}
