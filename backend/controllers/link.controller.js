import { ApprovedLink } from "../models/approved-link.model.js";
import { Blog } from "../models/blog.model.js";
import { Product } from "../models/product.model.js";
import { SeoPage } from "../models/seo-page.model.js";
import { decideLink, hasLink, loadApprovedLinks, normalizeUrl, unapprovedLinks } from "../lib/links.js";
import { notifyAdmins } from "../lib/realtime.js";

// Every text in a request body, except ids and the like that cannot hold a link.
function textsOf(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(textsOf);
  if (value && typeof value === "object") return Object.values(value).flatMap(textsOf);
  return [];
}

// The JSON-LD schema and the share image are read by search engines and are never links a visitor can open.
function linkTexts(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return textsOf(value);
  const { schema: _schema, ogImage: _ogImage, ...rest } = value;
  return textsOf(rest);
}

// Saving text with a new link to another website: an owner's save approves it, any other admin's save
// is stopped and the link is sent to the owners.
export function needsLinkApproval(place) {
  return async (req, res, next) => {
    try {
      await loadApprovedLinks({ fresh: true });
      const links = unapprovedLinks(linkTexts(req.body).join("\n"));
      if (!links.length) return next();
      const invalid = links.find((link) => !normalizeUrl(link));
      if (invalid) return res.status(400).json({ error: `"${invalid}" is not a valid link. Use a full https:// address, or a path on this site such as /catalog.` });
      if (links.length > 20) return res.status(400).json({ error: "Too many new links in one save (at most 20)." });
      if (req.admin?.owner) {
        for (const url of links) await decideLink({ url, approve: true, email: req.admin.email });
        return next();
      }
      const email = req.admin?.email || "";
      await Promise.all(links.map((url) => ApprovedLink.updateOne({ url }, { $set: { status: "pending", signature: "", requestedBy: email, place } }, { upsert: true })));
      notifyAdmins({ type: "admin-link", title: "A link needs the owner's approval", message: `${email} wants to add ${links.length} link(s) in ${place}. The owner can check them in Admin → Admins → Links.`, link: "/admin" });
      return res.status(403).json({ error: `Not saved: ${links.length === 1 ? "this link needs" : "these links need"} the owner's approval first: ${links.join(", ")}. The owner has been notified. Save again after approval, or remove the link.` });
    } catch (error) { next(error); }
  };
}

// Customer reviews, and codes added to stock, may not contain links at all.
export function noLinks(message, pick = (body) => body) {
  return (req, res, next) => (textsOf(pick(req.body || {})).some(hasLink) ? res.status(400).json({ error: message }) : next());
}
export const noLinksInCodes = noLinks("A code cannot contain a link. Enter only the code itself.", (body) => [body.codes, body.code, body.secretCode, body.lines, body.proxies, (Array.isArray(body.variants) ? body.variants : []).map((variant) => [variant?.codes, variant?.secretCode])]);

export function ownerOnly(req, res, next) {
  if (req.admin?.owner) return next();
  res.status(403).json({ error: "Only the owner can approve links." });
}

// Links waiting for a decision (requests, and links already in the site's text that nobody approved), then the approved ones.
export async function listLinks(_req, res, next) {
  try {
    const approved = await loadApprovedLinks({ fresh: true });
    const [saved, products, posts, pages] = await Promise.all([
      ApprovedLink.find().sort({ updatedAt: -1 }).lean(),
      Product.find({}, { name: 1, description: 1, seo: 1 }).lean(),
      Blog.find({}, { title: 1, content: 1, excerpt: 1, canonical: 1, relatedPath: 1 }).lean(),
      SeoPage.find({}, { key: 1, seo: 1 }).lean(),
    ]);
    const places = new Map();
    const scan = (place, value) => { for (const url of unapprovedLinks(textsOf(value).join("\n"))) places.set(url, [...(places.get(url) || []), place]); };
    for (const { name, description, seo } of products) scan(`Product: ${name}`, [description, linkTexts(seo)]);
    for (const { title, content, excerpt, canonical, relatedPath } of posts) scan(`Blog: ${title}`, [content, excerpt, canonical, relatedPath]);
    for (const { key, seo } of pages) scan(`SEO page: ${key}`, linkTexts(seo));
    const rejected = new Set(saved.filter((link) => link.status === "rejected").map((link) => link.url));
    const requests = new Map(saved.filter((link) => link.status === "pending" && !approved.has(link.url)).map((link) => [link.url, link]));
    const waiting = [...new Set([...requests.keys(), ...places.keys()])].filter((url) => !rejected.has(url) && normalizeUrl(url));
    res.json({
      waiting: waiting.map((url) => ({ url, places: places.get(url) || [requests.get(url)?.place].filter(Boolean), requestedBy: requests.get(url)?.requestedBy || "" })),
      approved: saved.filter((link) => approved.has(link.url)).map((link) => ({ url: link.url, decidedBy: link.decidedBy, decidedAt: link.decidedAt })),
    });
  } catch (error) { next(error); }
}

export async function saveLinkDecision(req, res, next) {
  try {
    if (typeof req.body?.url !== "string" || typeof req.body?.approve !== "boolean") return res.status(400).json({ error: "Choose a link and a decision." });
    const url = await decideLink({ url: req.body.url, approve: req.body.approve, email: req.admin.email });
    if (!url) return res.status(400).json({ error: "This is not a valid web address." });
    res.json({ url, approved: req.body.approve });
  } catch (error) { next(error); }
}
