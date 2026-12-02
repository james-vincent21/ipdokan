"use client";

import { useEffect, useState } from "react";
import { useErrorToast } from "@/lib/toast";

// Admin: who can open the admin panel, and which sections each admin can see.
// "Add admin" and "Edit access" open a modal with a checkbox per section.
export function AdminAccess({ api, admins, access, onChanged }) {
  const sections = access?.sections || [];
  // Non-owners can only give the sections they have themselves.
  const grantable = (key) => access?.owner || access?.permissions?.includes(key);
  const [modal, setModal] = useState(null); // { id, email, permissions: Set } — id "" for a new admin
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useErrorToast(error);

  useEffect(() => {
    if (!modal) return undefined;
    const onKey = (event) => { if (event.key === "Escape" && !busy) setModal(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal, busy]);

  const openNew = () => { setError(""); setModal({ id: "", email: "", permissions: new Set() }); };
  const openEdit = (admin) => { setError(""); setModal({ id: admin.id, email: admin.email, permissions: new Set(admin.permissions || []) }); };
  const toggle = (key) => setModal((current) => {
    const permissions = new Set(current.permissions);
    if (permissions.has(key)) permissions.delete(key); else permissions.add(key);
    return { ...current, permissions };
  });
  const allSelectable = sections.filter((section) => grantable(section.key)).map((section) => section.key);
  const allChecked = modal && allSelectable.length > 0 && allSelectable.every((key) => modal.permissions.has(key));
  const toggleAll = () => setModal((current) => ({ ...current, permissions: allChecked ? new Set() : new Set(allSelectable) }));

  async function save(event) {
    event.preventDefault();
    setError("");
    const permissions = sections.map((section) => section.key).filter((key) => modal.permissions.has(key));
    if (!permissions.length) return setError("Tick at least one section this admin can see.");
    setBusy(true);
    try {
      if (modal.id) {
        await api(`/admin/admins/${modal.id}`, { method: "PATCH", body: JSON.stringify({ permissions }) });
        await onChanged(`Access updated for ${modal.email}.`);
      } else {
        const result = await api("/admin/admins", { method: "POST", body: JSON.stringify({ email: modal.email, permissions }) });
        await onChanged(`${result.admin.email} can open the admin panel after signing in.`);
      }
      setModal(null);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  async function remove(admin) {
    if (!admin.id || !window.confirm(`Remove admin access for ${admin.email}?`)) return;
    setError("");
    try { await api(`/admin/admins/${admin.id}`, { method: "DELETE" }); await onChanged(`Admin access removed for ${admin.email}.`); }
    catch (requestError) { setError(requestError.message); }
  }

  const labelOf = (key) => sections.find((section) => section.key === key)?.label || key;

  return <section className="admin-card">
    <div className="admin-card-heading">
      <div><h2>Admin access</h2><p>Add an account email and tick the sections that admin can see. They sign in with the same email.</p></div>
      <button type="button" className="auth-submit admin-access-add" onClick={openNew}>Add admin</button>
    </div>
    <div className="admin-product-list">{admins.map((admin) => {
      const isSelf = admin.email === access?.email;
      return <article className="admin-product-row admin-access-row" key={admin.id || admin.email}>
        <div className="admin-product-info">
          <strong>{admin.email}{admin.owner && <span className="user-status is-admin">Owner</span>}{isSelf && <span className="user-status">You</span>}</strong>
          <span>{admin.owner ? "Set in backend environment · full access" : `Added ${admin.addedAt ? new Date(admin.addedAt).toLocaleDateString() : ""}${admin.addedBy ? ` by ${admin.addedBy}` : ""}`}</span>
          {!admin.owner && <div className="admin-access-chips">{admin.permissions.length === sections.length ? <span className="admin-access-chip is-all">All sections</span> : admin.permissions.map((key) => <span className="admin-access-chip" key={key}>{labelOf(key)}</span>)}</div>}
        </div>
        {!admin.owner && admin.id && <div className="admin-product-actions">
          {!(isSelf && !access?.owner) && <button type="button" className="admin-secondary" onClick={() => openEdit(admin)}>Edit access</button>}
          {!isSelf && <button type="button" className="admin-delete" onClick={() => remove(admin)}>Remove</button>}
        </div>}
      </article>;
    })}</div>

    {modal && <div className="admin-crop-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setModal(null); }}>
      <form className="admin-crop-dialog admin-access-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-access-title" onSubmit={save}>
        <header><div><h2 id="admin-access-title">{modal.id ? "Edit admin access" : "Add admin"}</h2><p>{modal.id ? modal.email : "Tick what this admin can see. Sections left unticked are hidden from them."}</p></div><button type="button" aria-label="Close" disabled={busy} onClick={() => setModal(null)}>×</button></header>
        {!modal.id && <label className="admin-access-email">Email address<input type="email" required autoFocus maxLength={254} value={modal.email} onChange={(event) => setModal({ ...modal, email: event.target.value })} placeholder="admin@example.com" /></label>}
        <div className="admin-access-select-all"><label className="admin-checkbox"><input type="checkbox" checked={Boolean(allChecked)} onChange={toggleAll} />Select all</label><small>{modal.permissions.size} of {sections.length} selected</small></div>
        <div className="admin-access-options">{sections.map((section) => {
          const allowed = grantable(section.key);
          return <label key={section.key} className={`admin-access-option${modal.permissions.has(section.key) ? " is-checked" : ""}${allowed ? "" : " is-disabled"}`} title={allowed ? undefined : "You do not have this section, so you cannot give it."}>
            <input type="checkbox" disabled={!allowed} checked={modal.permissions.has(section.key)} onChange={() => toggle(section.key)} />
            <span><b>{section.label}</b><small>{section.note}</small></span>
          </label>;
        })}</div>
        <footer><button type="button" className="admin-secondary" disabled={busy} onClick={() => setModal(null)}>Cancel</button><button type="submit" className="auth-submit" disabled={busy}>{busy ? "Saving…" : modal.id ? "Save access" : "Add admin"}</button></footer>
      </form>
    </div>}
  </section>;
}
