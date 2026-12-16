"use client";

import { useEffect, useMemo, useState } from "react";
import { useErrorToast } from "@/lib/toast";
import { slugify } from "@/lib/seo-routes.mjs";
import "@/styles/admin-seo.css";

// Admin → SEO: per page and per product, the fields the SEO team writes (focus keyword, title, meta
// description, canonical, schema, H1, intro, page text, FAQ…). Empty or unchanged fields use the
// default text from the SEO sheet (lib/seo-content.mjs), which the form shows filled in.

const SITE = "https://ipdokan.com";
const TEXT_KEYS = ["focusKeyword", "secondaryKeywords", "title", "description", "canonical", "h1", "intro", "content", "faqTitle", "schema", "ogImage", "imageAlt"];

// Effective values: the saved value, or the default when nothing is saved.
function formFrom(entry) {
  const form = {};
  for (const key of TEXT_KEYS) form[key] = entry.saved[key] || entry.defaults[key] || "";
  form.faq = (Array.isArray(entry.saved.faq) ? entry.saved.faq : entry.defaults.faq || []).map((item) => ({ q: item.q, a: item.a }));
  form.noindex = Boolean(entry.saved.noindex);
  form.slug = entry.slug || "";
  return form;
}

const lengthState = (length, min, max) => (!length ? "is-bad" : length < min || length > max ? "is-warn" : "is-good");
// Every word of the keyword must appear (any order; "proxies" counts for "proxy"), like the common SEO plugins.
const words = (text) => String(text || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
const SAME = { bd: "bangladesh", bdt: "taka", tk: "taka" };
const stem = (word) => SAME[word] || word.replace(/(ies|es|s)$/, (end) => end === "ies" ? "y" : "");
const has = (text, keyword) => {
  const wanted = words(keyword).map(stem);
  if (!wanted.length) return false;
  const found = words(text).map(stem);
  const present = new Set(found);
  // "711 proxy" also matches "711Proxy", "ipdokan" also matches "IP DOKAN".
  const glued = found.join("");
  return wanted.every((word) => present.has(word) || (word.length > 2 && glued.includes(word))) || glued.includes(wanted.join(""));
};
const plain = (text) => String(text || "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\{\{[^}]+\}\}/g, "").replace(/[#|*-]/g, " ");

// Quick checks shown in the list and the editor.
function checksFor(form, kind) {
  const keyword = form.focusKeyword.trim();
  const words = plain(`${form.intro}\n${form.content}`).split(/\s+/).filter(Boolean).length;
  let schemaOk = true;
  if (form.schema.trim()) { try { JSON.parse(form.schema); } catch { schemaOk = false; } }
  const placeholders = (`${form.intro}\n${form.content}`.match(/\[OWNER:/g) || []).length;
  return [
    { ok: Boolean(keyword), label: "Focus keyword set", skip: kind === "page" && !keyword && /policy|terms/.test(form.title.toLowerCase()) },
    { ok: has(form.title, keyword), label: "Focus keyword in title", skip: !keyword },
    { ok: has(form.description, keyword), label: "Focus keyword in meta description", skip: !keyword || !form.description },
    { ok: has(form.h1, keyword) || has(form.intro, keyword), label: "Focus keyword in H1 or intro", skip: !keyword },
    { ok: form.title.length >= 30 && form.title.length <= 65, label: `Title length ${form.title.length} (30–65)` },
    { ok: form.description.length >= 110 && form.description.length <= 160, label: `Meta description length ${form.description.length} (110–160)`, skip: form.noindex },
    { ok: Boolean(form.h1.trim()), label: "H1 set" },
    { ok: words >= 150, label: `${words} words of page text (150+)`, skip: form.noindex },
    { ok: schemaOk, label: schemaOk ? "Custom schema is valid JSON" : "Custom schema is not valid JSON", skip: !form.schema.trim() },
    { ok: !placeholders, label: placeholders ? `${placeholders} [OWNER: …] placeholder(s) hidden on the site until filled in` : "No owner placeholders left" },
  ].filter((check) => !check.skip);
}

function Counter({ value, min, max }) {
  return <span className={`seo-admin-count ${lengthState(value.length, min, max)}`}>{value.length} / {max}</span>;
}

function GooglePreview({ form, path }) {
  const url = `${SITE}${path === "/" ? "" : path}`.replace(/^https:\/\//, "").replace(/\//g, " › ");
  return <div className="seo-admin-preview" aria-label="Google search preview">
    <small>{url}</small>
    <strong>{form.title || "Page title"}</strong>
    <p>{form.description || "Add a meta description: one or two sentences that make people want to click."}</p>
  </div>;
}

function Editor({ entry, kind, api, onSaved, onClose }) {
  const [form, setForm] = useState(() => formFrom(entry));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useErrorToast(error);
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.type === "checkbox" ? event.target.checked : event.target.value }));
  const path = kind === "product" ? (entry.mergedInto || `/product/${form.slug || entry.id}`) : entry.path;
  const checks = checksFor(form, kind);
  const changedFromDefault = TEXT_KEYS.some((key) => (entry.saved[key] || "") !== "") || Array.isArray(entry.saved.faq);

  async function save(event) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const body = { ...form, faq: form.faq.filter((item) => item.q.trim() && item.a.trim()) };
      const url = kind === "product" ? `/admin/seo/products/${entry.id}` : `/admin/seo/pages/${entry.key}`;
      const result = await api(url, { method: "PUT", body: JSON.stringify(body) });
      onSaved({ ...entry, saved: result.saved, ...(kind === "product" ? { slug: result.slug, path: entry.mergedInto || result.path, defaults: result.defaults } : {}) });
      setNotice("Saved. The page shows the new text on its next load.");
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  function resetToDefault() {
    if (!window.confirm("Put back the default text from the SEO sheet in every field? Your changes are kept until you press Save.")) return;
    setForm({ ...formFrom({ ...entry, saved: { faq: null } }), slug: form.slug });
  }

  const setFaq = (index, key, value) => setForm((current) => ({ ...current, faq: current.faq.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item) }));
  const moveFaq = (index, step) => setForm((current) => {
    const faq = [...current.faq];
    const [item] = faq.splice(index, 1);
    faq.splice(Math.max(0, Math.min(faq.length, index + step)), 0, item);
    return { ...current, faq };
  });

  return <section className="admin-card seo-admin-editor" aria-label={`SEO for ${entry.label || entry.name}`}>
    <header className="seo-admin-editor-head">
      <div><span className="seo-admin-kicker">{kind === "product" ? "Product page" : "Site page"}</span><h2>{entry.label || entry.name}</h2>
        <a href={path} target="_blank" rel="noreferrer">{SITE}{path === "/" ? "/" : path} ↗</a></div>
      <button type="button" className="admin-secondary" onClick={onClose}>Close</button>
    </header>
    {entry.mergedInto && <p className="admin-notice">This product has no page of its own: its old address redirects (301) to <a href={entry.mergedInto} target="_blank" rel="noreferrer">{entry.mergedInto}</a>. Edit that page under “Pages & categories”.</p>}
    {(entry.suggestedName || entry.suggestedBrand) && <p className="admin-notice">The SEO sheet suggests renaming this product{entry.suggestedName ? ` to “${entry.suggestedName}”` : ""}{entry.suggestedBrand ? ` with brand “${entry.suggestedBrand}”` : ""}. Change the name and brand in the Products tab.</p>}
    {notice && <p className="admin-notice" role="status">{notice}</p>}
    <div className="seo-admin-editor-grid">
      <form className="seo-admin-form" onSubmit={save}>
        <fieldset>
          <legend>Search result</legend>
          <label>Focus keyword <span className="admin-help-text">The main search phrase this page should rank for.</span><input maxLength={120} value={form.focusKeyword} onChange={set("focusKeyword")} placeholder="buy proxy in bangladesh" /></label>
          <label>Secondary keywords <span className="admin-help-text">Comma separated. Use them naturally in the text.</span><input maxLength={600} value={form.secondaryKeywords} onChange={set("secondaryKeywords")} /></label>
          <label><span className="seo-admin-label-row">SEO title <Counter value={form.title} min={30} max={65} /></span><span className="admin-help-text">Shown as the blue link on Google. Keep the focus keyword near the start; end with “| IP DOKAN”.</span><input required maxLength={120} value={form.title} onChange={set("title")} /></label>
          <label><span className="seo-admin-label-row">Meta description <Counter value={form.description} min={110} max={160} /></span><span className="admin-help-text">The text under the title on Google (120–155 characters).</span><textarea rows={3} maxLength={320} value={form.description} onChange={set("description")} /></label>
          {kind === "product" && !entry.mergedInto && <label>URL slug <span className="admin-help-text">The page address: /product/your-slug. Lowercase letters, numbers and hyphens. The old /product/&lt;id&gt; address redirects here (301).</span>
            <span className="seo-admin-inline"><span className="seo-admin-prefix">/product/</span><input maxLength={80} value={form.slug} onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))} placeholder={slugify(entry.name)} /><button type="button" className="admin-secondary" onClick={() => setForm((current) => ({ ...current, slug: slugify(entry.name) }))}>From name</button></span></label>}
          <label>Canonical URL <span className="admin-help-text">Leave as is unless another page should rank instead. Empty = this page ({path}).</span><input maxLength={300} value={form.canonical} onChange={set("canonical")} placeholder={`${SITE}${path === "/" ? "/" : path}`} /></label>
          <label className="admin-checkbox seo-admin-check"><input type="checkbox" checked={form.noindex} onChange={set("noindex")} />Hide from search engines (noindex) and from the sitemap</label>
        </fieldset>
        <fieldset>
          <legend>On the page</legend>
          <label>H1 heading <span className="admin-help-text">One per page; include the focus keyword.</span><input required maxLength={200} value={form.h1} onChange={set("h1")} /></label>
          <label>Short description / intro <span className="admin-help-text">The paragraph under the H1 (2–3 sentences).</span><textarea rows={4} maxLength={1500} value={form.intro} onChange={set("intro")} /></label>
          <label>Page text <span className="admin-help-text">“## ” heading, “### ” sub-heading, “- ” bullet, “1. ” step, “| a | b |” table row, [text](/link), **bold**. Blocks: {"{{plans}}"} plan table, {"{{products}}"} product cards, {"{{faq}}"} where the FAQ goes, {"{{cta}}"} buttons, {"{{price:isp}}"} live price. Leave an empty line between blocks.</span>
            <textarea className="seo-admin-content" rows={18} maxLength={60000} value={form.content} onChange={set("content")} /></label>
        </fieldset>
        <fieldset>
          <legend>FAQ <span className="admin-help-text">Shown on the page and sent to Google as FAQPage schema.</span></legend>
          <label>FAQ heading<input maxLength={160} value={form.faqTitle} onChange={set("faqTitle")} placeholder="Frequently Asked Questions" /></label>
          {form.faq.map((item, index) => <div className="seo-admin-faq" key={index}>
            <input aria-label={`Question ${index + 1}`} maxLength={300} value={item.q} onChange={(event) => setFaq(index, "q", event.target.value)} placeholder="Question" />
            <textarea aria-label={`Answer ${index + 1}`} rows={2} maxLength={2000} value={item.a} onChange={(event) => setFaq(index, "a", event.target.value)} placeholder="Answer" />
            <div className="seo-admin-faq-actions">
              <button type="button" className="admin-secondary" disabled={!index} onClick={() => moveFaq(index, -1)} aria-label="Move up">↑</button>
              <button type="button" className="admin-secondary" disabled={index === form.faq.length - 1} onClick={() => moveFaq(index, 1)} aria-label="Move down">↓</button>
              <button type="button" className="admin-delete" onClick={() => setForm((current) => ({ ...current, faq: current.faq.filter((_, itemIndex) => itemIndex !== index) }))}>Remove</button>
            </div>
          </div>)}
          {form.faq.length < 30 && <button type="button" className="admin-secondary" onClick={() => setForm((current) => ({ ...current, faq: [...current.faq, { q: "", a: "" }] }))}>+ Add question</button>}
        </fieldset>
        <fieldset>
          <legend>Schema &amp; sharing</legend>
          <p className="admin-help-text">Added automatically: <strong>{entry.schemaHint || "WebPage + BreadcrumbList"}</strong>{form.faq.length ? " + FAQPage" : ""}. Paste extra JSON-LD below only if you need more (no &lt;script&gt; tag).</p>
          <label>Custom schema (JSON-LD)<textarea className="seo-admin-code" rows={6} maxLength={20000} value={form.schema} onChange={set("schema")} placeholder={'{\n  "@context": "https://schema.org",\n  "@type": "…"\n}'} spellCheck={false} /></label>
          <label>Social share image (OG) <span className="admin-help-text">https:// image, 1200×630. Empty: the product image or the logo.</span><input maxLength={1000} value={form.ogImage} onChange={set("ogImage")} placeholder="https://…" /></label>
          {kind === "product" && <label>Image alt text <span className="admin-help-text">Describes the product image. Usually the product name.</span><input maxLength={200} value={form.imageAlt} onChange={set("imageAlt")} /></label>}
        </fieldset>
        <div className="admin-form-actions seo-admin-actions">
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Saving…" : "Save SEO"}</button>
          <button type="button" className="admin-secondary" onClick={resetToDefault} disabled={busy}>Use sheet defaults</button>
          {changedFromDefault && <span className="admin-help-text">Edited{entry.saved.updatedBy ? ` by ${entry.saved.updatedBy}` : ""}{entry.saved.updatedAt ? ` · ${new Date(entry.saved.updatedAt).toLocaleString()}` : ""}</span>}
        </div>
      </form>
      <aside className="seo-admin-side">
        <GooglePreview form={form} path={path} />
        <div className="seo-admin-checks"><h3>SEO checks</h3><ul>{checks.map((check) => <li key={check.label} className={check.ok ? "is-good" : "is-warn"}><span aria-hidden="true">{check.ok ? "✓" : "!"}</span>{check.label}</li>)}</ul></div>
      </aside>
    </div>
  </section>;
}

export function AdminSeo({ api }) {
  const [data, setData] = useState(null);
  const [view, setView] = useState("pages");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  useErrorToast(error);

  useEffect(() => {
    let active = true;
    api("/admin/seo").then((result) => { if (active) setData(result); }).catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [api]);

  const rows = useMemo(() => {
    const list = view === "pages" ? data?.pages || [] : data?.products || [];
    const needle = query.trim().toLowerCase();
    return list.filter((entry) => !needle || `${entry.label || entry.name} ${entry.path} ${entry.category || ""} ${entry.saved.focusKeyword || entry.defaults.focusKeyword || ""}`.toLowerCase().includes(needle));
  }, [data, view, query]);

  function saved(entry) {
    setData((current) => ({ ...current, [view]: current[view].map((item) => (view === "pages" ? item.key === entry.key : item.id === entry.id) ? entry : item) }));
    setSelected(entry);
  }

  if (!data) return <section className="admin-card"><p className="admin-loading">{error ? "SEO settings could not be loaded." : "Loading SEO settings…"}</p></section>;
  const selectedKey = selected && (selected.key || selected.id);

  return <div className="seo-admin">
    {selected && <Editor key={selectedKey} entry={selected} kind={view === "pages" ? "page" : "product"} api={api} onSaved={saved} onClose={() => setSelected(null)} />}
    <section className="admin-card">
      <div className="seo-admin-toolbar">
        <div className="seo-admin-tabs" role="group" aria-label="What to edit">
          <button type="button" className={view === "pages" ? "is-active" : ""} aria-pressed={view === "pages"} onClick={() => { setView("pages"); setSelected(null); }}>Pages &amp; categories <small>{data.pages.length}</small></button>
          <button type="button" className={view === "products" ? "is-active" : ""} aria-pressed={view === "products"} onClick={() => { setView("products"); setSelected(null); }}>Products <small>{data.products.length}</small></button>
        </div>
        <input type="search" className="seo-admin-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search pages, URLs, keywords…" aria-label="Search" />
      </div>
      <div className="admin-table-scroll"><table className="admin-table seo-admin-table">
        <thead><tr><th>{view === "pages" ? "Page" : "Product"}</th><th>Focus keyword</th><th>Title</th><th>Meta</th><th>Checks</th><th><span className="sr-only">Edit</span></th></tr></thead>
        <tbody>{rows.map((entry) => {
          const form = formFrom(entry);
          const checks = checksFor(form, view === "pages" ? "page" : "product");
          const passed = checks.filter((check) => check.ok).length;
          const edited = TEXT_KEYS.some((key) => entry.saved[key]) || Array.isArray(entry.saved.faq);
          return <tr key={entry.key || entry.id} className={selectedKey === (entry.key || entry.id) ? "is-selected" : undefined}>
            <td><strong>{entry.label || entry.name}</strong>{entry.active === false && <span className="user-status is-banned">Hidden</span>}{form.noindex && <span className="user-status is-banned">noindex</span>}{edited && <span className="user-status">Edited</span>}<small className="seo-admin-path">{entry.mergedInto ? `→ 301 ${entry.mergedInto}` : entry.path}</small></td>
            <td>{form.focusKeyword || <span className="seo-admin-missing">—</span>}</td>
            <td><span className={`seo-admin-count ${lengthState(form.title.length, 30, 65)}`}>{form.title.length}</span></td>
            <td><span className={`seo-admin-count ${form.noindex ? "is-good" : lengthState(form.description.length, 110, 160)}`}>{form.description.length}</span></td>
            <td><span className={`seo-admin-score ${passed === checks.length ? "is-good" : passed >= checks.length * 0.6 ? "is-warn" : "is-bad"}`}>{passed}/{checks.length}</span></td>
            <td><button type="button" className="admin-secondary" onClick={() => { setSelected(entry); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit SEO</button></td>
          </tr>;
        })}</tbody>
      </table></div>
      {!rows.length && <p className="admin-loading">Nothing matches “{query}”.</p>}
      {view === "products" && <p className="admin-help-text seo-admin-foot">Products without a slug keep the /product/&lt;id&gt; address. Give each product the slug from the SEO sheet (for example 9proxy-ip); old links then redirect to it.</p>}
    </section>
  </div>;
}
