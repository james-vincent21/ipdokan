"use client";

import { useCallback, useEffect, useState } from "react";
import { useErrorToast } from "@/lib/toast";

// Admin → Admins (owner only): links to other websites wait here until the owner approves them.
// The address is shown as plain text on purpose, so checking the list never opens an unknown site.
export function AdminLinks({ api }) {
  const [links, setLinks] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  useErrorToast(error);

  const load = useCallback(() => api("/admin/links").then(setLinks).catch((requestError) => setError(requestError.message)), [api]);
  useEffect(() => { load(); }, [load]);

  async function decide(url, approve) {
    setBusy(url);
    setError("");
    try { await api("/admin/links", { method: "POST", body: JSON.stringify({ url, approve }) }); await load(); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(""); }
  }

  if (!links) return null;
  return <section className="admin-card">
    <div className="admin-card-heading"><div><h2>Links <small>({links.waiting.length} waiting)</small></h2><p>Links to other websites stay hidden on the site until you approve them. Approve only addresses you know.</p></div></div>
    {links.waiting.length === 0 && <p>No links are waiting for approval.</p>}
    <div className="admin-product-list">
      {links.waiting.map((link) => <article className="admin-product-row admin-access-row" key={link.url}>
        <div className="admin-product-info"><strong style={{ overflowWrap: "anywhere" }}>{link.url}</strong><span>{link.places.join(", ")}{link.requestedBy ? ` · requested by ${link.requestedBy}` : ""}</span></div>
        <div className="admin-product-actions">
          <button type="button" className="admin-secondary" disabled={Boolean(busy)} onClick={() => decide(link.url, true)}>{busy === link.url ? "Saving…" : "Approve"}</button>
          <button type="button" className="admin-delete" disabled={Boolean(busy)} onClick={() => decide(link.url, false)}>Reject</button>
        </div>
      </article>)}
      {links.approved.map((link) => <article className="admin-product-row admin-access-row" key={link.url}>
        <div className="admin-product-info"><strong style={{ overflowWrap: "anywhere" }}>{link.url}</strong><span>Approved{link.decidedBy ? ` by ${link.decidedBy}` : ""}</span></div>
        <div className="admin-product-actions"><button type="button" className="admin-delete" disabled={Boolean(busy)} onClick={() => decide(link.url, false)}>Remove approval</button></div>
      </article>)}
    </div>
  </section>;
}
