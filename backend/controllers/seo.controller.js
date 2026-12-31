import mongoose from "mongoose";
import { Product } from "../models/product.model.js";
import { SeoPage } from "../models/seo-page.model.js";
import { Blog } from "../models/blog.model.js";
import { SEO_TEXT_LIMITS } from "../models/seo-fields.js";
import { ProductActivity } from "../models/product-activity.model.js";
import { categoryLocations } from "../lib/myproxyapi.js";
import { cleanHref, cleanText } from "../lib/links.js";
import { publicProduct } from "./store.controller.js";
import { PROXY_TYPE_REDIRECTS, SEO_PAGES, SEO_PAGE_KEYS, SEO_PRODUCTS } from "../../lib/seo-content.mjs";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const OBJECT_ID_RE = /^[a-f0-9]{24}$/i;
const TEXT_FIELDS = Object.keys(SEO_TEXT_LIMITS).filter((key) => key !== "updatedBy");

export class SeoError extends Error {}

// Plain copy of the saved SEO fields (empty values mean "use the default").
function savedSeo(seo) {
  const value = seo && typeof seo.toObject === "function" ? seo.toObject() : seo || {};
  const result = {};
  for (const key of TEXT_FIELDS) result[key] = typeof value[key] === "string" ? value[key] : "";
  result.faq = Array.isArray(value.faq) ? value.faq.map((item) => ({ q: item.q || "", a: item.a || "" })) : null;
  result.noindex = Boolean(value.noindex);
  result.updatedBy = value.updatedBy || "";
  result.updatedAt = value.updatedAt || null;
  return result;
}

// The same fields for the public site, without links that no owner approved.
function publicSeo(seo) {
  const value = savedSeo(seo);
  for (const key of ["title", "description", "h1", "intro", "content", "faqTitle", "imageAlt"]) value[key] = cleanText(value[key]);
  value.canonical = cleanHref(value.canonical);
  if (value.faq) value.faq = value.faq.map((item) => ({ q: cleanText(item.q), a: cleanText(item.a) }));
  return value;
}

// The default fields of a product page: the sheet's text for known slugs, otherwise the template formula.
function productDefaults(product) {
  const known = SEO_PRODUCTS[product.slug];
  const name = product.name;
  const base = {
    focusKeyword: "", secondaryKeywords: "", title: `${name} – Buy in BDT | IP DOKAN`,
    description: String(product.description || "").replace(/\s+/g, " ").trim().slice(0, 155),
    canonical: "", h1: name, intro: product.description || "", content: "", faqTitle: "", faq: [], schema: "", ogImage: "", imageAlt: name, noindex: false,
  };
  if (!known) return base;
  const { match: _match, proxyType: _proxyType, name: _name, brand: _brand, ...fields } = known;
  return { ...base, ...fields, imageAlt: fields.h1 || name };
}

function pageDefaults(key) {
  const { label: _label, path: _path, schema: _schema, category: _category, proxyTypes: _proxyTypes, ...fields } = SEO_PAGES[key];
  return { canonical: "", schema: "", ogImage: "", imageAlt: "", noindex: false, ...fields };
}

// Reads and checks the fields sent from the admin form. Values equal to the default are stored empty,
// so later changes to the default text still reach the page.
function readSeoBody(body, defaults, actor) {
  const input = body && typeof body === "object" ? body : {};
  const seo = {};
  for (const key of TEXT_FIELDS) {
    const raw = input[key] === undefined || input[key] === null ? "" : String(input[key]);
    const value = key === "content" ? raw.replace(/\r\n?/g, "\n").trim() : raw.trim();
    if (value.length > SEO_TEXT_LIMITS[key]) throw new SeoError(`${key} is too long (at most ${SEO_TEXT_LIMITS[key]} characters).`);
    seo[key] = value === String(defaults[key] ?? "").trim() ? "" : value;
  }
  if (seo.canonical && !/^(https:\/\/|\/)/.test(seo.canonical)) throw new SeoError("The canonical URL must start with https:// or /.");
  if (seo.ogImage && !/^https:\/\//.test(seo.ogImage)) throw new SeoError("The OG image must be an https:// address.");
  if (seo.schema) {
    let parsed;
    try { parsed = JSON.parse(seo.schema); } catch { throw new SeoError("The schema is not valid JSON. Paste only the JSON-LD object, without the <script> tag."); }
    if (!parsed || typeof parsed !== "object") throw new SeoError("The schema must be a JSON object or a list of objects.");
  }
  if (input.faq === null || input.faq === undefined) seo.faq = undefined;
  else {
    if (!Array.isArray(input.faq) || input.faq.length > 30) throw new SeoError("The FAQ must be a list of at most 30 questions.");
    const faq = input.faq.map((item) => ({ q: String(item?.q || "").trim().slice(0, 300), a: String(item?.a || "").trim().slice(0, 2000) })).filter((item) => item.q && item.a);
    const same = JSON.stringify(faq) === JSON.stringify((defaults.faq || []).map((item) => ({ q: item.q, a: item.a })));
    seo.faq = same ? undefined : faq;
  }
  seo.noindex = Boolean(input.noindex);
  seo.updatedBy = actor || "";
  seo.updatedAt = new Date();
  return seo;
}

// ---- Public ----

// Saved SEO fields of a site page; the site merges them over the defaults.
export async function getSeoPage(req, res, next) {
  try {
    const key = String(req.params.key || "");
    if (!SEO_PAGES[key]) return res.status(404).json({ error: "Unknown page." });
    const page = await SeoPage.findOne({ key }).lean();
    res.json({ key, seo: publicSeo(page?.seo) });
  } catch (error) { next(error); }
}

// One product page by slug or id, with its SEO fields and where it should redirect to (if anywhere).
export async function getProductPage(req, res, next) {
  try {
    const ref = String(req.params.ref || "").trim().toLowerCase();
    const byId = OBJECT_ID_RE.test(ref);
    const product = byId ? await Product.findOne({ _id: ref, active: true }).lean() : SLUG_RE.test(ref) ? await Product.findOne({ slug: ref, active: true }).lean() : null;
    if (!product) return res.status(404).json({ error: "Product not found." });
    const merged = PROXY_TYPE_REDIRECTS[product.source === "myproxyapi" ? product.supplierCategory : ""];
    const redirect = merged || (byId && product.slug ? `/product/${product.slug}` : "");
    const locations = product.source === "myproxyapi" && product.supplierCategory ? await categoryLocations(product.supplierCategory).catch(() => []) : [];
    res.json({ product: publicProduct(product, locations), seo: publicSeo(product.seo), redirect, updatedAt: product.updatedAt });
  } catch (error) { next(error); }
}

// Everything the sitemap needs: product pages, published posts and how many products each category has.
export async function sitemapData(_req, res, next) {
  try {
    const [products, posts, pages] = await Promise.all([
      Product.find({ active: true }, { slug: 1, source: 1, supplierCategory: 1, category: 1, updatedAt: 1, "seo.noindex": 1 }).lean(),
      Blog.find({ published: true }, { slug: 1, updatedAt: 1, publishedAt: 1 }).sort({ publishedAt: -1 }).lean(),
      SeoPage.find({}, { key: 1, "seo.noindex": 1, updatedAt: 1 }).lean(),
    ]);
    const categoryCounts = {};
    for (const product of products) categoryCounts[product.category] = (categoryCounts[product.category] || 0) + 1;
    res.json({
      products: products.filter((product) => !(product.source === "myproxyapi" && PROXY_TYPE_REDIRECTS[product.supplierCategory]) && !product.seo?.noindex)
        .map((product) => ({ path: `/product/${product.slug || product._id}`, updatedAt: product.updatedAt })),
      posts: posts.map((post) => ({ path: `/blog/${post.slug}`, updatedAt: post.updatedAt || post.publishedAt })),
      pages: Object.fromEntries(pages.map((page) => [page.key, { noindex: Boolean(page.seo?.noindex), updatedAt: page.updatedAt }])),
      categoryCounts,
    });
  } catch (error) { next(error); }
}

// ---- Admin ----

export async function adminSeoOverview(_req, res, next) {
  try {
    const [pages, products] = await Promise.all([
      SeoPage.find().lean(),
      Product.find({}, { name: 1, brand: 1, category: 1, slug: 1, source: 1, supplierCategory: 1, active: 1, description: 1, imageUrl: 1, seo: 1, updatedAt: 1 }).sort({ category: 1, name: 1 }).lean(),
    ]);
    const savedPages = new Map(pages.map((page) => [page.key, page]));
    res.json({
      pages: SEO_PAGE_KEYS.map((key) => ({ key, label: SEO_PAGES[key].label, path: SEO_PAGES[key].path, schemaHint: SEO_PAGES[key].schema || "", defaults: pageDefaults(key), saved: savedSeo(savedPages.get(key)?.seo) })),
      products: products.map((product) => {
        const mergedInto = product.source === "myproxyapi" ? PROXY_TYPE_REDIRECTS[product.supplierCategory] || "" : "";
        const known = SEO_PRODUCTS[product.slug];
        return {
          id: String(product._id), name: product.name, brand: product.brand || "", category: product.category, active: product.active !== false, imageUrl: product.imageUrl || "",
          slug: product.slug || "", path: mergedInto || `/product/${product.slug || product._id}`, mergedInto,
          suggestedName: known && known.name !== product.name ? known.name : "", suggestedBrand: known && known.brand !== (product.brand || "") ? known.brand : "",
          schemaHint: "Product + Offer + BreadcrumbList", defaults: productDefaults(product), saved: savedSeo(product.seo),
        };
      }),
    });
  } catch (error) { next(error); }
}

export async function adminSavePageSeo(req, res, next) {
  try {
    const key = String(req.params.key || "");
    if (!SEO_PAGES[key]) return res.status(404).json({ error: "Unknown page." });
    const seo = readSeoBody(req.body, pageDefaults(key), req.admin?.email);
    const page = await SeoPage.findOneAndUpdate({ key }, { $set: { seo } }, { upsert: true, new: true, runValidators: true }).lean();
    res.json({ key, saved: savedSeo(page.seo) });
  } catch (error) {
    if (error instanceof SeoError || error?.name === "ValidationError") return res.status(400).json({ error: error.message });
    next(error);
  }
}

export async function adminSaveProductSeo(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid product id." });
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found." });
    const slug = String(req.body?.slug ?? product.slug ?? "").trim().toLowerCase();
    if (slug && (!SLUG_RE.test(slug) || slug.length > 80)) return res.status(400).json({ error: "The slug may use only a–z, 0–9 and single hyphens, for example 9proxy-ip." });
    if (slug && OBJECT_ID_RE.test(slug)) return res.status(400).json({ error: "The slug cannot look like a product id." });
    if (slug && await Product.exists({ slug, _id: { $ne: product._id } })) return res.status(409).json({ error: `Another product already uses the slug "${slug}".` });
    const before = product.slug || "";
    // The default text depends on the slug, so compare against the defaults for the new slug.
    const seo = readSeoBody(req.body, productDefaults({ ...product.toObject(), slug }), req.admin?.email);
    product.slug = slug || undefined;
    product.seo = seo;
    await product.save();
    await ProductActivity.create({ productId: String(product._id), productName: product.name, action: "edited", adminEmail: req.admin?.email || "", details: before !== slug ? `SEO updated; URL /product/${before || product._id} → /product/${slug || product._id}` : "SEO updated" }).catch(() => {});
    res.json({ id: String(product._id), slug: product.slug || "", path: `/product/${product.slug || product._id}`, defaults: productDefaults(product.toObject()), saved: savedSeo(product.seo) });
  } catch (error) {
    if (error instanceof SeoError || error?.name === "ValidationError") return res.status(400).json({ error: error.message });
    if (error?.code === 11000) return res.status(409).json({ error: "Another product already uses this slug." });
    next(error);
  }
}
