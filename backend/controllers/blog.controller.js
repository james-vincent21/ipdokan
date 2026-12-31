import mongoose from "mongoose";
import { Blog } from "../models/blog.model.js";
import { cleanHref, cleanSitePath, cleanText, isSitePath } from "../lib/links.js";

const MAX_CONTENT = 100000;

function slugify(text) {
  return String(text || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
}

// A free slug based on `wanted` (or the title). Titles with no Latin letters get "post-<time>".
async function uniqueSlug(wanted, title, exceptId) {
  const base = slugify(wanted) || slugify(title) || `post-${Date.now().toString(36)}`;
  for (let index = 0; index < 50; index += 1) {
    const slug = index ? `${base}-${index + 1}` : base;
    const taken = await Blog.exists(exceptId ? { slug, _id: { $ne: exceptId } } : { slug });
    if (!taken) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

const SEO_LIMITS = { seoTitle: 120, metaDescription: 320, focusKeyword: 120, canonical: 300, coverAlt: 200, authorName: 80, relatedPath: 300, relatedLabel: 120 };
const SEO_LABELS = { seoTitle: "The SEO title", metaDescription: "The meta description", focusKeyword: "The focus keyword", canonical: "The canonical URL", coverAlt: "The image alt text", authorName: "The author name", relatedPath: "The related page", relatedLabel: "The related page label" };
const SEO_KEYS = Object.keys(SEO_LIMITS);
const pickSeo = (post) => Object.fromEntries(SEO_KEYS.map((key) => [key, post[key] || ""]));

const validImageUrl = (url) => !url || /^https:\/\/[^\s"'<>]+$/i.test(url);

function readBody(body) {
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const content = typeof body?.content === "string" ? body.content.replace(/\r\n?/g, "\n").trim() : "";
  const excerpt = typeof body?.excerpt === "string" ? body.excerpt.trim() : "";
  const coverImage = typeof body?.coverImage === "string" ? body.coverImage.trim() : "";
  if (!title) return { error: "Add a title." };
  if (title.length > 200) return { error: "The title must be 200 characters or fewer." };
  if (!content) return { error: "Write the post text." };
  if (content.length > MAX_CONTENT) return { error: `The post text must be ${MAX_CONTENT.toLocaleString("en")} characters or fewer.` };
  if (excerpt.length > 400) return { error: "The short summary must be 400 characters or fewer." };
  if (!validImageUrl(coverImage)) return { error: "The cover image must be an https:// link." };
  const seo = {};
  for (const [key, max] of Object.entries(SEO_LIMITS)) {
    seo[key] = typeof body?.[key] === "string" ? body[key].trim() : "";
    if (seo[key].length > max) return { error: `${SEO_LABELS[key]} must be ${max} characters or fewer.` };
  }
  if (seo.canonical && !/^(https:\/\/|\/)/.test(seo.canonical)) return { error: "The canonical URL must start with https:// or /." };
  if (seo.relatedPath && !isSitePath(seo.relatedPath)) return { error: "The related page must be a path on this site, for example /isp-proxy." };
  return { title, content, excerpt, coverImage, published: body?.published !== false, slug: typeof body?.slug === "string" ? body.slug : "", ...seo };
}

// The summary shown on cards: the excerpt, or the start of the first text paragraph.
function summaryOf(post) {
  if (post.excerpt) return post.excerpt;
  const paragraph = String(post.content || "").split(/\n\s*\n/).map((block) => block.trim()).find((block) => block && !block.startsWith("## ") && !/^!\[[^\]]*\]\([^)]+\)$/.test(block)) || "";
  return paragraph.length > 220 ? `${paragraph.slice(0, 217).trimEnd()}…` : paragraph;
}

const readingMinutes = (content) => Math.max(1, Math.round(String(content || "").split(/\s+/).filter(Boolean).length / 200));

function publicCard(post) {
  return { id: String(post._id), slug: post.slug, title: cleanText(post.title), excerpt: cleanText(summaryOf(post)), coverImage: post.coverImage, coverAlt: post.coverAlt || "", publishedAt: post.publishedAt || post.createdAt, readingMinutes: readingMinutes(post.content) };
}

const adminView = (post) => ({ id: String(post._id), slug: post.slug, title: post.title, excerpt: post.excerpt, coverImage: post.coverImage, content: post.content, published: post.published, publishedAt: post.publishedAt, authorEmail: post.authorEmail, updatedBy: post.updatedBy, createdAt: post.createdAt, updatedAt: post.updatedAt, ...pickSeo(post) });

// Public: published posts, newest first.
export async function listBlogs(req, res, next) {
  try {
    const limit = Math.min(60, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
    const page = Math.min(1000, Math.max(1, Number.parseInt(req.query.page, 10) || 1));
    const [posts, total] = await Promise.all([
      Blog.find({ published: true }, { title: 1, slug: 1, excerpt: 1, coverImage: 1, coverAlt: 1, content: 1, publishedAt: 1, createdAt: 1 }).sort({ publishedAt: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Blog.countDocuments({ published: true }),
    ]);
    res.json({ posts: posts.map(publicCard), page, pages: Math.max(1, Math.ceil(total / limit)), total });
  } catch (error) { next(error); }
}

// Public: one published post by its slug, with a few other recent posts.
export async function getBlog(req, res, next) {
  try {
    const post = await Blog.findOne({ slug: String(req.params.slug || "").toLowerCase(), published: true }).lean();
    if (!post) return res.status(404).json({ error: "Post not found." });
    const more = await Blog.find({ published: true, _id: { $ne: post._id } }, { title: 1, slug: 1, excerpt: 1, coverImage: 1, content: 1, publishedAt: 1, createdAt: 1 }).sort({ publishedAt: -1 }).limit(3).lean();
    res.json({ post: { ...publicCard(post), content: cleanText(post.content), updatedAt: post.updatedAt, ...pickSeo(post), canonical: cleanHref(post.canonical) || "", relatedPath: cleanSitePath(post.relatedPath) }, more: more.map(publicCard) });
  } catch (error) { next(error); }
}

export async function adminListBlogs(_req, res, next) {
  try {
    const posts = await Blog.find().sort({ createdAt: -1 }).lean();
    res.json({ posts: posts.map(adminView) });
  } catch (error) { next(error); }
}

export async function createBlog(req, res, next) {
  try {
    const fields = readBody(req.body);
    if (fields.error) return res.status(400).json({ error: fields.error });
    const slug = await uniqueSlug(fields.slug, fields.title);
    const post = await Blog.create({ ...fields, slug, publishedAt: fields.published ? new Date() : null, authorEmail: req.admin.email, updatedBy: req.admin.email });
    res.status(201).json({ post: adminView(post) });
  } catch (error) { next(error); }
}

export async function updateBlog(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid post." });
    const post = await Blog.findById(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found." });
    const fields = readBody(req.body);
    if (fields.error) return res.status(400).json({ error: fields.error });
    const slug = fields.slug && slugify(fields.slug) !== post.slug ? await uniqueSlug(fields.slug, fields.title, post._id) : post.slug;
    Object.assign(post, { title: fields.title, content: fields.content, excerpt: fields.excerpt, coverImage: fields.coverImage, published: fields.published, slug, updatedBy: req.admin.email, ...pickSeo(fields) });
    if (fields.published && !post.publishedAt) post.publishedAt = new Date();
    await post.save();
    res.json({ post: adminView(post) });
  } catch (error) { next(error); }
}

export async function deleteBlog(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid post." });
    const result = await Blog.deleteOne({ _id: req.params.id });
    if (!result.deletedCount) return res.status(404).json({ error: "Post not found." });
    res.json({ removed: req.params.id });
  } catch (error) { next(error); }
}
