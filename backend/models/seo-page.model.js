import mongoose from "mongoose";
import { seoSchema } from "./seo-fields.js";

// SEO overrides for one site page (home, catalog, category pages, policies…), keyed as in lib/seo-content.mjs.
const seoPageSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
  seo: { type: seoSchema, default: () => ({}) },
}, { timestamps: true });

export const SeoPage = mongoose.models.SeoPage || mongoose.model("SeoPage", seoPageSchema);
