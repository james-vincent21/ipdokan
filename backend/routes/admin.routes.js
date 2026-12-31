import express, { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { requireAdmin, requirePermission as can } from "../middleware/admin.middleware.js";
import { addAdminEmail, addCodes, addProduct, adminOrders, adminOverview, adminProducts, adminReviews, adminUsers, cancelOrder, confirmOrderPayment, deleteOrder, deleteProduct, deleteProductReview, editProduct, holdOrder, listAdminEmails, productActivity, removeAdminEmail, replyToProductReview, setProductStock, updateAdminPermissions } from "../controllers/store.controller.js";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, imageTooLarge, uploadBlogImage, uploadProductImage } from "../controllers/upload.controller.js";
import { adminGetSiteStatus, setDevMode } from "../controllers/site-status.controller.js";
import { banUser, creditUserWallet, debitUserWallet, deleteUser, lookupUser, recentTopups, searchUsers, unbanUser, userProfile } from "../controllers/admin-users.controller.js";
import { adminActivity } from "../controllers/activity.controller.js";
import { couponOrders, createCoupon, deleteCoupon, listCoupons, updateCoupon } from "../controllers/coupon.controller.js";
import { adminChangeProxyCredentials, adminChangeProxyProtocol, importSupplierProducts, retrySupplierDelivery, setSupplierDelivery, supplierPlans, supplierPrice, supplierStatus } from "../controllers/supplier.controller.js";
import { adminListBlogs, createBlog, deleteBlog, updateBlog } from "../controllers/blog.controller.js";
import { adminSaveProductSeo, adminSavePageSeo, adminSeoOverview } from "../controllers/seo.controller.js";
import { listLinks, needsLinkApproval, noLinksInCodes, ownerOnly, saveLinkDecision } from "../controllers/link.controller.js";
import { resetUserTwoFactor } from "../controllers/two-factor.controller.js";
import { adminTwoFactorState, requireAdminCode } from "../middleware/two-factor.middleware.js";
import { ADMIN_PERMISSIONS } from "../lib/admin-permissions.js";

const router = Router();
router.use(requireAuth, requireAdmin);
// Every admin: who they are and which sections they can open.
router.get("/access", async (req, res, next) => {
  try { res.json({ isAdmin: true, twoFactor: await adminTwoFactorState(req), email: req.admin.email, owner: req.admin.owner, permissions: req.admin.permissions, sections: ADMIN_PERMISSIONS }); } catch (error) { next(error); }
});
// With ADMIN_TWO_FACTOR=true everything below also needs a Google Authenticator code (valid for 12 hours in this browser).
router.use(requireAdminCode);

// Each route below needs one of the listed permissions (see lib/admin-permissions.js).
router.get("/admins", can("admins"), listAdminEmails);
router.post("/admins", can("admins"), addAdminEmail);
router.patch("/admins/:id", can("admins"), updateAdminPermissions);
router.delete("/admins/:id", can("admins"), removeAdminEmail);
// Links to other websites that owners have approved or still have to check.
router.get("/links", ownerOnly, listLinks);
router.post("/links", ownerOnly, saveLinkDecision);
router.get("/overview", can("overview"), adminOverview);
router.get("/site-status", can("overview"), adminGetSiteStatus);
router.put("/site-status/dev-mode", can("overview"), setDevMode);
router.get("/wallet-topups", can("overview"), recentTopups);
// Coupons pick products from this list; the overview order filter uses it for variant names.
router.get("/products", can("products", "coupons", "overview", "orders"), adminProducts);
router.post("/uploads/product-image", can("products"), express.raw({ type: IMAGE_TYPES, limit: MAX_IMAGE_BYTES }), uploadProductImage, imageTooLarge);
router.post("/uploads/blog-image", can("blogs"), express.raw({ type: IMAGE_TYPES, limit: MAX_IMAGE_BYTES }), uploadBlogImage, imageTooLarge);
router.post("/products", can("products"), noLinksInCodes, needsLinkApproval("Products"), addProduct);
router.patch("/products/:id", can("products"), noLinksInCodes, needsLinkApproval("Products"), editProduct);
router.delete("/products/:id", can("products"), deleteProduct);
router.post("/products/:id/codes", can("products"), noLinksInCodes, addCodes);
router.patch("/products/:id/stock", can("products"), noLinksInCodes, setProductStock);
router.get("/users", can("users"), adminUsers);
// Customer search is used by wallet credit (Users) and by coupons limited to chosen customers.
router.get("/users/search", can("users", "coupons"), searchUsers);
router.get("/users/:id/lookup", can("users"), lookupUser);
router.get("/users/:id/profile", can("users"), userProfile);
router.post("/users/:id/wallet-credit", can("users"), creditUserWallet);
router.post("/users/:id/wallet-debit", can("users"), debitUserWallet);
router.post("/users/:id/two-factor-reset", can("users"), resetUserTwoFactor);
router.post("/users/:id/ban", can("users"), banUser);
router.post("/users/:id/unban", can("users"), unbanUser);
router.delete("/users/:id", can("users"), deleteUser);
router.get("/activity", can("activity"), adminActivity);
router.get("/coupons", can("coupons"), listCoupons);
router.post("/coupons", can("coupons"), createCoupon);
router.patch("/coupons/:id", can("coupons"), updateCoupon);
router.get("/coupons/:id/orders", can("coupons"), couponOrders);
router.delete("/coupons/:id", can("coupons"), deleteCoupon);
router.get("/reviews", can("reviews"), adminReviews);
router.patch("/products/:id/reviews/:reviewId/reply", can("reviews"), needsLinkApproval("Reviews"), replyToProductReview);
router.delete("/products/:id/reviews/:reviewId", can("reviews"), deleteProductReview);
router.get("/product-activity", can("product_history"), productActivity);
// The overview's stats, chart and recent orders are built from the order list.
router.get("/orders", can("orders", "overview"), adminOrders);
router.post("/orders/:id/confirm-payment", can("orders"), confirmOrderPayment);
router.post("/orders/:id/hold", can("orders"), holdOrder);
router.post("/orders/:id/cancel", can("orders"), cancelOrder);
router.delete("/orders/:id", can("orders"), deleteOrder);
router.post("/orders/:id/supplier-retry", can("orders"), retrySupplierDelivery);
router.patch("/orders/:id/supplier-delivery", can("orders"), noLinksInCodes, setSupplierDelivery);
router.patch("/orders/:id/proxy-credentials", can("orders"), adminChangeProxyCredentials);
router.patch("/orders/:id/proxy-protocol", can("orders"), adminChangeProxyProtocol);
router.get("/supplier/status", can("products"), supplierStatus);
router.get("/supplier/plans", can("products"), supplierPlans);
router.post("/supplier/price", can("products"), supplierPrice);
router.post("/supplier/import", can("products"), importSupplierProducts);
router.get("/blogs", can("blogs"), adminListBlogs);
router.post("/blogs", can("blogs"), needsLinkApproval("Blogs"), createBlog);
router.patch("/blogs/:id", can("blogs"), needsLinkApproval("Blogs"), updateBlog);
router.delete("/blogs/:id", can("blogs"), deleteBlog);
router.get("/seo", can("seo"), adminSeoOverview);
router.put("/seo/pages/:key", can("seo"), needsLinkApproval("SEO"), adminSavePageSeo);
router.put("/seo/products/:id", can("seo"), needsLinkApproval("SEO"), adminSaveProductSeo);
export default router;
