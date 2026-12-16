import { Router } from "express";
import { getProductPage, getSeoPage, sitemapData } from "../controllers/seo.controller.js";

// Public, read-only: the website's server reads these to build page titles, text, schema and the sitemap.
const router = Router();
router.get("/pages/:key", getSeoPage);
router.get("/products/:ref", getProductPage);
router.get("/sitemap", sitemapData);

export default router;
