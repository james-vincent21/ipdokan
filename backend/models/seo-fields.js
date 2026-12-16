import mongoose from "mongoose";

// Search-engine fields shared by product pages and site pages (Admin → SEO).
// An empty value means "use the default" from lib/seo-content.mjs.
const faqSchema = new mongoose.Schema({
  q: { type: String, trim: true, maxlength: 300, default: "" },
  a: { type: String, trim: true, maxlength: 2000, default: "" },
}, { _id: false });

export const seoSchema = new mongoose.Schema({
  focusKeyword: { type: String, trim: true, maxlength: 120, default: "" },
  secondaryKeywords: { type: String, trim: true, maxlength: 600, default: "" },
  title: { type: String, trim: true, maxlength: 120, default: "" },
  description: { type: String, trim: true, maxlength: 320, default: "" },
  canonical: { type: String, trim: true, maxlength: 300, default: "" },
  h1: { type: String, trim: true, maxlength: 200, default: "" },
  intro: { type: String, trim: true, maxlength: 1500, default: "" },
  content: { type: String, maxlength: 60000, default: "" },
  faqTitle: { type: String, trim: true, maxlength: 160, default: "" },
  // null: use the default FAQ. An empty list hides the FAQ.
  faq: { type: [faqSchema], default: undefined },
  // Extra JSON-LD added to the page, as JSON text (one object or a list).
  schema: { type: String, maxlength: 20000, default: "" },
  ogImage: { type: String, trim: true, maxlength: 1000, default: "" },
  imageAlt: { type: String, trim: true, maxlength: 200, default: "" },
  noindex: { type: Boolean, default: false },
  updatedBy: { type: String, trim: true, lowercase: true, default: "" },
  updatedAt: { type: Date, default: null },
}, { _id: false });

export const SEO_TEXT_LIMITS = Object.fromEntries(Object.entries(seoSchema.obj).filter(([, rule]) => rule.type === String).map(([key, rule]) => [key, rule.maxlength]));
