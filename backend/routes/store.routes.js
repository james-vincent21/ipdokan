import { Router } from "express";
import { optionalAuth, requireAuth } from "../middleware/auth.middleware.js";
import { confirmZinipayPayment, createZinipayInvoice } from "../controllers/zinipay.controller.js";
import { confirmCryptomusPayment, createCryptomusInvoice } from "../controllers/cryptomus.controller.js";
import { binancePaymentInfo, confirmBinancePayment, createBinancePayment } from "../controllers/binance.controller.js";
import { changeMyProxyCredentials, changeMyProxyProtocol, listProxyStore } from "../controllers/supplier.controller.js";
import { getSiteStatus } from "../controllers/site-status.controller.js";
import { confirmTopup, createTopup, getWallet, getWalletBalance, payWithWallet } from "../controllers/wallet.controller.js";
import { checkCoupon } from "../controllers/coupon.controller.js";
import { recordActivity } from "../controllers/activity.controller.js";
import { ipLookup } from "../controllers/ip-lookup.controller.js";
import { listNotifications, markNotificationsRead, setNotificationRead } from "../lib/realtime.js";
import { addProductReview, completeDemoPayment, createOrder, createStripeCheckout, listMyOrders, listProductReviews, listProducts, paymentMode, toggleProductReviewLike } from "../controllers/store.controller.js";
import { browserSession, disconnectTwoFactor, enableTwoFactor, renewBackupCodes, sendSetupCode, setupTwoFactor, twoFactorStatus, verifyTwoFactor } from "../controllers/two-factor.controller.js";
import { requireWalletCode } from "../middleware/two-factor.middleware.js";
import { noLinks } from "../controllers/link.controller.js";
import { withApprovedLinks } from "../lib/links.js";

const router = Router();
router.get("/site-status", getSiteStatus);
router.get("/ip-lookup", ipLookup);
router.get("/products", withApprovedLinks, listProducts);
router.get("/proxies", listProxyStore);
router.get("/payments/mode", paymentMode);
router.get("/products/:id/reviews", optionalAuth, listProductReviews);
router.post("/products/:id/reviews", requireAuth, noLinks("Links are not allowed in reviews."), addProductReview);
router.post("/products/:id/reviews/:reviewId/like", requireAuth, toggleProductReviewLike);
router.post("/coupons/check", optionalAuth, checkCoupon);
router.post("/activity", optionalAuth, recordActivity);
router.use("/orders", requireAuth);
router.get("/orders", listMyOrders);
router.post("/orders", createOrder);
router.patch("/orders/:id/proxy-credentials", changeMyProxyCredentials);
router.patch("/orders/:id/proxy-protocol", changeMyProxyProtocol);
router.post("/payments/stripe/session", requireAuth, createStripeCheckout);
router.post("/payments/demo/complete", requireAuth, completeDemoPayment);
router.post("/payments/zinipay/create", requireAuth, createZinipayInvoice);
router.post("/payments/zinipay/confirm", requireAuth, confirmZinipayPayment);
router.post("/payments/cryptomus/create", requireAuth, createCryptomusInvoice);
router.post("/payments/cryptomus/confirm", requireAuth, confirmCryptomusPayment);
router.post("/payments/binance/create", requireAuth, createBinancePayment);
router.get("/payments/binance/:ref", requireAuth, binancePaymentInfo);
router.post("/payments/binance/:ref/confirm", requireAuth, confirmBinancePayment);
router.post("/payments/wallet/create", requireAuth, requireWalletCode, payWithWallet);
router.get("/wallet", requireAuth, getWallet);
router.get("/wallet/balance", requireAuth, getWalletBalance);
router.post("/wallet/topups", requireAuth, createTopup);
router.post("/wallet/topups/:id/confirm", requireAuth, confirmTopup);
// Notifications: newest first with the unread count (?before=<date> for older ones, ?unread=1 for unread only).
router.get("/notifications", requireAuth, async (req, res, next) => {
  try { res.json(await listNotifications(req.user.id, { before: req.query.before, limit: req.query.limit, unreadOnly: req.query.unread === "1" })); } catch (error) { next(error); }
});
router.patch("/notifications/:id", requireAuth, async (req, res, next) => {
  try {
    const unread = await setNotificationRead(req.user.id, req.params.id, req.body?.read !== false);
    if (unread === null) return res.status(404).json({ error: "Notification not found." });
    res.json({ ok: true, unread });
  } catch (error) { next(error); }
});
router.post("/notifications/read", requireAuth, async (req, res, next) => {
  try { await markNotificationsRead(req.user.id); res.json({ ok: true }); } catch (error) { next(error); }
});
// Google Authenticator: connect it, and check a code for a purchase or the admin panel.
router.use("/two-factor", requireAuth, browserSession);
router.get("/two-factor", twoFactorStatus);
router.post("/two-factor/email-code", sendSetupCode);
router.post("/two-factor/setup", setupTwoFactor);
router.post("/two-factor/enable", enableTwoFactor);
router.post("/two-factor/verify", verifyTwoFactor);
router.post("/two-factor/backup-codes", renewBackupCodes);
router.post("/two-factor/disconnect", disconnectTwoFactor);
export default router;
