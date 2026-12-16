"use client";

import { useEffect, useRef, useState } from "react";
import { useErrorToast } from "@/lib/toast";
import { BlogContent } from "./blog-content";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const SEO_KEYS = ["seoTitle", "metaDescription", "focusKeyword", "canonical", "coverAlt", "authorName", "relatedPath", "relatedLabel"];
const emptyPost = { title: "", slug: "", excerpt: "", coverImage: "", content: "", published: true, ...Object.fromEntries(SEO_KEYS.map((key) => [key, ""])) };

// Admin: write blog posts with a cover image and images between paragraphs.
export function AdminBlogs({ api }) {
  const [posts, setPosts] = useState(null);
  const [form, setForm] = useState(emptyPost);
  const [editingId, setEditingId] = useState("");
  const [preview, setPreview] = useState(false);
  const [uploading, setUploading] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const contentRef = useRef(null);
  const formRef = useRef(null);
  useErrorToast(error);

  useEffect(() => {
    let active = true;
    api("/admin/blogs").then((result) => { if (active) setPosts(result.posts); }).catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [api]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.type === "checkbox" ? event.target.checked : event.target.value }));

  async function upload(file) {
    if (!IMAGE_TYPES.includes(file.type)) throw new Error("Choose a JPG, PNG, WebP, GIF or AVIF image.");
    if (file.size > 5 * 1024 * 1024) throw new Error("The image must be 5 MB or smaller.");
    const result = await api("/admin/uploads/blog-image", { method: "POST", body: file, headers: { "Content-Type": file.type } });
    return result.url;
  }

  async function uploadCover(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(""); setUploading("cover");
    try { const url = await upload(file); setForm((current) => ({ ...current, coverImage: url })); }
    catch (requestError) { setError(requestError.message); }
    finally { setUploading(""); }
  }

  // Puts `text` as its own paragraph at the cursor in the post text.
  function insertBlock(text) {
    const area = contentRef.current;
    setForm((current) => {
      const start = area ? area.selectionStart : current.content.length;
      const end = area ? area.selectionEnd : current.content.length;
      const before = current.content.slice(0, start).replace(/\s+$/, "");
      const after = current.content.slice(end).replace(/^\s+/, "");
      const content = `${before}${before ? "\n\n" : ""}${text}${after ? `\n\n${after}` : "\n\n"}`;
      const cursor = before.length + (before ? 2 : 0) + text.length + 2;
      requestAnimationFrame(() => { if (area) { area.focus(); area.setSelectionRange(cursor, cursor); } });
      return { ...current, content };
    });
  }

  async function uploadInline(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(""); setUploading("inline");
    try {
      const url = await upload(file);
      const caption = window.prompt("Image caption (optional):", "") || "";
      insertBlock(`![${caption.replace(/[\[\]]/g, "")}](${url})`);
    } catch (requestError) { setError(requestError.message); }
    finally { setUploading(""); }
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      if (editingId) {
        const result = await api(`/admin/blogs/${editingId}`, { method: "PATCH", body: JSON.stringify(form) });
        setPosts((current) => current.map((post) => post.id === editingId ? result.post : post));
        setNotice(`"${result.post.title}" updated.`);
      } else {
        const result = await api("/admin/blogs", { method: "POST", body: JSON.stringify(form) });
        setPosts((current) => [result.post, ...(current || [])]);
        setNotice(result.post.published ? `"${result.post.title}" is published on the blog.` : `"${result.post.title}" saved as a draft.`);
      }
      setForm(emptyPost); setEditingId(""); setPreview(false);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  function edit(post) {
    setEditingId(post.id); setNotice(""); setPreview(false);
    setForm({ title: post.title, slug: post.slug, excerpt: post.excerpt || "", coverImage: post.coverImage || "", content: post.content, published: post.published, ...Object.fromEntries(SEO_KEYS.map((key) => [key, post[key] || ""])) });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function togglePublished(post) {
    setError(""); setNotice("");
    try {
      const result = await api(`/admin/blogs/${post.id}`, { method: "PATCH", body: JSON.stringify({ ...post, published: !post.published }) });
      setPosts((current) => current.map((item) => item.id === post.id ? result.post : item));
    } catch (requestError) { setError(requestError.message); }
  }

  async function remove(post) {
    if (!window.confirm(`Delete the post "${post.title}"? This cannot be undone.`)) return;
    setError(""); setNotice("");
    try {
      await api(`/admin/blogs/${post.id}`, { method: "DELETE" });
      setPosts((current) => current.filter((item) => item.id !== post.id));
      if (editingId === post.id) { setEditingId(""); setForm(emptyPost); }
    } catch (requestError) { setError(requestError.message); }
  }

  return <>
    <section className="admin-card" ref={formRef}>
      <h2>{editingId ? "Edit post" : "Write a blog post"}</h2>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <form className="admin-form admin-blog-form" onSubmit={save}>
        <label>Title<input required maxLength={200} value={form.title} onChange={set("title")} placeholder="How to choose the right proxy" /></label>
        <label>Link (optional) <span className="admin-help-text">Shown in the address: /blog/your-link. Made from the title when empty.</span><input maxLength={120} value={form.slug} onChange={set("slug")} placeholder="how-to-choose-the-right-proxy" /></label>
        <label>Short summary (optional) <span className="admin-help-text">Shown on the blog list. The first paragraph is used when empty.</span><textarea rows={2} maxLength={400} value={form.excerpt} onChange={set("excerpt")} /></label>
        <div className="admin-image-field"><span>Cover image <span className="admin-help-text">Shown at the top of the post and on the blog list.</span></span>
          <div className="admin-image-row">
            <div className="admin-image-preview admin-blog-cover-preview">{form.coverImage ? <img src={form.coverImage} alt="Cover preview" /> : <span>No image</span>}</div>
            <div className="admin-image-actions">
              <label className={`admin-secondary admin-image-upload${uploading === "cover" ? " is-busy" : ""}`}>{uploading === "cover" ? "Uploading…" : form.coverImage ? "Change image" : "Upload image"}<input type="file" accept={IMAGE_TYPES.join(",")} disabled={Boolean(uploading)} onChange={uploadCover} /></label>
              {form.coverImage && <button type="button" className="admin-secondary" onClick={() => setForm({ ...form, coverImage: "" })}>Remove</button>}
              <small className="admin-help-text">JPG, PNG, WebP, GIF or AVIF, up to 5 MB.</small>
            </div>
          </div>
        </div>
        <div className="admin-blog-editor">
          <div className="admin-blog-toolbar">
            <span>Post text</span>
            <button type="button" className="admin-secondary" onClick={() => insertBlock("## Heading")}>Add heading</button>
            <label className={`admin-secondary admin-image-upload${uploading === "inline" ? " is-busy" : ""}`}>{uploading === "inline" ? "Uploading…" : "Insert image"}<input type="file" accept={IMAGE_TYPES.join(",")} disabled={Boolean(uploading)} onChange={uploadInline} /></label>
            <button type="button" className={`admin-secondary${preview ? " is-active" : ""}`} aria-pressed={preview} onClick={() => setPreview((current) => !current)}>{preview ? "Back to editing" : "Preview"}</button>
          </div>
          <p className="admin-help-text">Leave an empty line between paragraphs. Start a line with “## ” for a heading. “Insert image” uploads a picture and places it where the cursor is.</p>
          {preview
            ? <div className="admin-blog-preview">{form.title && <h1 className="blog-post-title">{form.title}</h1>}<BlogContent content={form.content} />{!form.content.trim() && <p className="admin-empty">Nothing written yet.</p>}</div>
            : <textarea ref={contentRef} required rows={18} maxLength={100000} value={form.content} onChange={set("content")} placeholder={"Write the first paragraph here.\n\nLeave an empty line, then write the next paragraph.\n\n## A heading\n\nMore text…"} />}
        </div>
        <details className="admin-blog-seo" open={Boolean(form.seoTitle || form.metaDescription || form.focusKeyword)}>
          <summary>SEO for this post <span className="admin-help-text">Title and description on Google, author, image alt and the “Ready to buy?” link. Empty fields use the post title and summary.</span></summary>
          <label>Focus keyword<input maxLength={120} value={form.focusKeyword} onChange={set("focusKeyword")} placeholder="proxy setup guide" /></label>
          <label>SEO title <span className="admin-help-text">{(form.seoTitle || `${form.title} | IP DOKAN Blog`).length} characters (aim for 50–60). Empty: “{form.title || "Post title"} | IP DOKAN Blog”.</span><input maxLength={120} value={form.seoTitle} onChange={set("seoTitle")} /></label>
          <label>Meta description <span className="admin-help-text">{form.metaDescription.length} characters (aim for 120–155). Empty: the short summary.</span><textarea rows={2} maxLength={320} value={form.metaDescription} onChange={set("metaDescription")} /></label>
          <label>Author name <span className="admin-help-text">Shown under the title (“By …”) and in the Article schema.</span><input maxLength={80} value={form.authorName} onChange={set("authorName")} /></label>
          <label>Cover image alt text<input maxLength={200} value={form.coverAlt} onChange={set("coverAlt")} placeholder={form.title} /></label>
          <label>Related page link <span className="admin-help-text">“Ready to buy?” box under the post, e.g. /isp-proxy or /product/9proxy-ip.</span><input maxLength={300} value={form.relatedPath} onChange={set("relatedPath")} placeholder="/isp-proxy" /></label>
          <label>Related page label<input maxLength={120} value={form.relatedLabel} onChange={set("relatedLabel")} placeholder="ISP proxy plans" /></label>
          <label>Canonical URL <span className="admin-help-text">Leave empty unless another page should rank instead.</span><input maxLength={300} value={form.canonical} onChange={set("canonical")} placeholder="/blog/your-link" /></label>
        </details>
        <label className="admin-checkbox"><input type="checkbox" checked={form.published} onChange={set("published")} />Published (visible on the blog)</label>
        <div className="admin-form-actions"><button className="auth-submit" type="submit" disabled={busy || Boolean(uploading)}>{busy ? "Saving…" : editingId ? "Save post" : form.published ? "Publish post" : "Save draft"}</button>{editingId && <button type="button" className="admin-secondary" onClick={() => { setEditingId(""); setForm(emptyPost); setPreview(false); }}>Cancel</button>}</div>
      </form>
    </section>
    <section className="admin-card">
      <h2>Blog posts <small>({posts?.length || 0})</small></h2>
      {!posts ? <p className="admin-loading">Loading posts…</p> : posts.length ? <div className="admin-product-list">{posts.map((post) => <article className="admin-product-row" key={post.id}>
        <div className="admin-product-thumb admin-blog-thumb">{post.coverImage ? <img src={post.coverImage} alt="" /> : (post.title.trim().charAt(0).toUpperCase() || "B")}</div>
        <div className="admin-product-info">
          <strong>{post.title} <span className={`user-status${post.published ? "" : " is-banned"}`}>{post.published ? "Published" : "Draft"}</span></strong>
          <span>/blog/{post.slug}{post.publishedAt ? ` · ${new Date(post.publishedAt).toLocaleDateString()}` : ""}</span>
          <small>By {post.authorEmail || "admin"}{post.updatedBy && post.updatedBy !== post.authorEmail ? ` · last edited by ${post.updatedBy}` : ""}</small>
        </div>
        <div className="admin-product-actions">
          {post.published && <a className="admin-secondary" href={`/blog/${post.slug}`} target="_blank" rel="noreferrer">View</a>}
          <button type="button" className="admin-secondary" onClick={() => edit(post)}>Edit</button>
          <button type="button" className="admin-secondary" onClick={() => togglePublished(post)}>{post.published ? "Unpublish" : "Publish"}</button>
          <button type="button" className="admin-delete" onClick={() => remove(post)}>Delete</button>
        </div>
      </article>)}</div> : <p className="admin-loading">No posts yet. Write one above.</p>}
    </section>
  </>;
}
