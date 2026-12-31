import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../config/env.js";
import { ApprovedLink } from "../models/approved-link.model.js";
import { SEO_PAGES, SEO_PRODUCTS } from "../../lib/seo-content.mjs";

// Links to other websites are shown only after an owner approves them (Admin → Admins → Links).
// They are checked when an admin saves text and again when the public site reads it.
const LINK_RE = /\[([^\]]*)\]\(\s*([^)\s]+)[^)]*\)|(https?:\/\/[^\s<>"'`)\]]+|(?<![:\w])\/\/(?=[\w-]+\.)[^\s<>"'`)\]]+|www\.[^\s<>"'`)\]]+)/gi;
const ANY_LINK_RE = /https?:|\bwww\.|\b(?:t\.me|telegra\.ph|bit\.ly)\/|\btrycloudflare\b/i;

export const hasLink = (text) => ANY_LINK_RE.test(String(text || ""));

// A path on this site. "//host" and "/\host" open another website, so they are not paths.
export const isSitePath = (href) => /^\/(?![/\\])[^\s"'<>\\]*$/.test(String(href || ""));

// One spelling per address. "" when it is not a normal web address (javascript:, data:, …).
export function normalizeUrl(href) {
  let raw = String(href || "").trim().replace(/[.,;:!?]+$/, "");
  if (/^\/\//.test(raw)) raw = `https:${raw}`;
  else if (/^www\./i.test(raw)) raw = `https://${raw}`;
  try {
    const url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return "";
    return `${url.protocol}//${url.host}${url.pathname.replace(/\/+$/, "")}${url.search}`;
  } catch { return ""; }
}

// A slug written without the first "/", such as 9proxy-ip or product/9proxy-ip. Browsers open it on this site.
const isSlug = (href) => /^(?!www\.)[a-z0-9][a-z0-9._~%/-]*(?:[?#][^\s"'<>\\]*)?$/i.test(href);

const isInternal = (href) => isSitePath(href) || isSlug(href) || /^#/.test(href) || /^mailto:[^\s]+$/i.test(href);

function findLinks(text) {
  return [...String(text || "").matchAll(LINK_RE)].map((match) => match[2] ?? match[3]).filter((href) => !isInternal(href));
}

// Links written in the site's own code need no approval.
const builtIn = new Set(findLinks([SEO_PAGES, SEO_PRODUCTS].map((value) => JSON.stringify(value)).join("\n").replace(/\\n/g, "\n")).map(normalizeUrl).filter(Boolean));

function isOwnUrl(url) {
  const { hostname, pathname } = new URL(url);
  if (["ipdokan.com", "www.ipdokan.com", "schema.org"].includes(hostname)) return true;
  // Images uploaded from the admin panel.
  return hostname === "res.cloudinary.com" && Boolean(config.cloudinaryCloudName) && pathname.startsWith(`/${config.cloudinaryCloudName}/image/`);
}

const sign = (url) => createHmac("sha256", config.betterAuthSecret || "development").update(`approved-link:${url}`).digest("hex");
function signatureMatches(url, signature) {
  const expected = Buffer.from(sign(url));
  const given = Buffer.from(String(signature || ""));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

let approved = new Set();
let loadedAt = 0;
export async function loadApprovedLinks({ fresh = false } = {}) {
  if (!fresh && Date.now() - loadedAt < 10_000) return approved;
  const links = await ApprovedLink.find({ status: "approved" }, { url: 1, signature: 1 }).lean();
  approved = new Set(links.filter((link) => signatureMatches(link.url, link.signature)).map((link) => link.url));
  loadedAt = Date.now();
  return approved;
}

function isAllowed(href) {
  if (isInternal(href)) return true;
  const url = normalizeUrl(href);
  return Boolean(url) && (builtIn.has(url) || isOwnUrl(url) || approved.has(url));
}

// The links in a text that still need approval. Call loadApprovedLinks() first.
export function unapprovedLinks(text) {
  return [...new Set(findLinks(text).filter((href) => !isAllowed(href)).map((href) => normalizeUrl(href) || String(href).slice(0, 200)))];
}

// The text for the public site: unapproved links are taken out, a labelled link keeps its label.
export function cleanText(text) {
  if (typeof text !== "string" || !text) return text;
  return text.replace(LINK_RE, (whole, label, target, bare) => (isAllowed(target ?? bare) ? whole : label || ""));
}
export const cleanHref = (href) => (!href || isAllowed(String(href)) ? href : "");
export const cleanSitePath = (href) => (isSitePath(href) ? href : "");

// Public routes: the approved list is loaded before the controller builds its answer.
export async function withApprovedLinks(_req, _res, next) {
  try { await loadApprovedLinks(); next(); } catch (error) { next(error); }
}

export async function decideLink({ url, approve, email }) {
  const normalized = normalizeUrl(url);
  if (!normalized) return null;
  await ApprovedLink.updateOne({ url: normalized }, { $set: { status: approve ? "approved" : "rejected", signature: approve ? sign(normalized) : "", decidedBy: email, decidedAt: new Date() }, $setOnInsert: { requestedBy: email } }, { upsert: true });
  await loadApprovedLinks({ fresh: true });
  return normalized;
}

// ---- Delivered codes ----

export const CODE_ON_HOLD = "This code is being checked. Please contact IP DOKAN support.";

// Codes never contain a link. One that does was changed by someone else, so it is not shown to the customer.
export function safeCodes(order) {
  const codes = order.deliveredCodes?.length ? order.deliveredCodes : order.deliveredCode ? [order.deliveredCode] : [];
  if (!codes.some(hasLink)) return codes;
  console.error(`SECURITY: order ${order._id} holds a link in place of its code; it was hidden from the customer.`);
  return [CODE_ON_HOLD];
}
