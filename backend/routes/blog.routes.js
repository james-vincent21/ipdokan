import { Router } from "express";
import { getBlog, listBlogs } from "../controllers/blog.controller.js";

// Public blog: published posts only.
const router = Router();
router.get("/", listBlogs);
router.get("/:slug", getBlog);
export default router;
