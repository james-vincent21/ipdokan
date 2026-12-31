import { Router } from "express";
import { getBlog, listBlogs } from "../controllers/blog.controller.js";
import { withApprovedLinks } from "../lib/links.js";

// Public blog: published posts only.
const router = Router();
router.use(withApprovedLinks);
router.get("/", listBlogs);
router.get("/:slug", getBlog);
export default router;
