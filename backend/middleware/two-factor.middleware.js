import { config } from "../config/env.js";
import { Order } from "../models/order.model.js";
import { passMatches, passVersion, twoFactorOf } from "../lib/two-factor.js";

export const ADMIN_COOKIE = "ipd_admin_2fa";
export const DEVICE_COOKIE = "ipd_2fa_device";
const cookieOf = (req, name) => String(req.headers.cookie || "").split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1) || "";

export async function adminTwoFactorState(req) {
  if (!config.adminTwoFactor) return { enabled: false, verified: true };
  const record = await twoFactorOf(req.user.id);
  const verified = Boolean(record && req.session?.id) && passMatches(cookieOf(req, ADMIN_COOKIE), "admin", [req.user.id, req.session.id, passVersion(record)]);
  return { enabled: Boolean(record), verified };
}

// Admin panel, only with ADMIN_TWO_FACTOR=true: every admin also needs a code from Google Authenticator.
export async function requireAdminCode(req, res, next) {
  try {
    const state = await adminTwoFactorState(req);
    if (state.verified) return next();
    res.status(403).json({ error: "Enter your Google Authenticator code to open the admin panel.", twoFactor: state.enabled ? "verify" : "setup" });
  } catch (error) { next(error); }
}

// The customer ticked "do not ask again on this device" (30 days). Reconnecting the app ends it.
export const trustedDevice = (req, record) => passMatches(cookieOf(req, DEVICE_COOKIE), "device", [req.user.id, passVersion(record)]);

// Paying from the wallet: customers who turned 2FA on enter a code, unless this device is trusted. The pass
// is made for one checkout, so the orders must belong to it. Other payment methods never need a code.
export async function requireWalletCode(req, res, next) {
  try {
    const record = await twoFactorOf(req.user.id);
    if (!record || trustedDevice(req, record)) return next();
    const ids = Array.isArray(req.body?.orderIds) ? req.body.orderIds.filter((id) => /^[a-f0-9]{24}$/i.test(String(id))) : [];
    const orders = ids.length ? await Order.find({ _id: { $in: ids }, userId: String(req.user.id) }, { checkoutId: 1 }).lean() : [];
    const checkoutId = orders[0]?.checkoutId;
    if (checkoutId && orders.length === ids.length && orders.every((order) => order.checkoutId === checkoutId) && passMatches(req.body?.purchasePass, "purchase", [req.user.id, checkoutId])) return next();
    res.status(403).json({ error: "Enter your Google Authenticator code to pay from your wallet.", twoFactor: "purchase" });
  } catch (error) { next(error); }
}
