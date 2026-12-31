import mongoose from "mongoose";
import QRCode from "qrcode";
import { config } from "../config/env.js";
import { AdminEmail } from "../models/admin-email.model.js";
import { ADMIN_PASS_MS, DEVICE_PASS_MS, PURCHASE_PASS_MS, TwoFactorError, checkCode, finishSetup, makePass, newEmailCode, passVersion, removeTwoFactor, replaceBackupCodes, startSetup, twoFactorOf } from "../lib/two-factor.js";
import { queueSecurityEmail } from "../lib/queue.js";
import { ADMIN_COOKIE, DEVICE_COOKIE, trustedDevice } from "../middleware/two-factor.middleware.js";

const handler = (run) => async (req, res, next) => {
  try { await run(req, res); }
  catch (error) { if (error instanceof TwoFactorError) return res.status(error.status).json({ error: error.message }); next(error); }
};
const text = (value) => (typeof value === "string" ? value.trim().slice(0, 40) : "");
const tell = (email, message) => queueSecurityEmail({ email, ...message }).catch((error) => console.error("Security email failed:", error.message));

// Only a browser sign-in can manage codes, not an API token.
export function browserSession(req, res, next) {
  if (req.session?.id) return next();
  res.status(403).json({ error: "Sign in on the website to manage Google Authenticator." });
}

const cookieOptions = (maxAge) => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api", maxAge });

async function giveAdminPass(req, res) {
  const record = await twoFactorOf(req.user.id);
  res.cookie(ADMIN_COOKIE, makePass("admin", [req.user.id, req.session.id, passVersion(record)], ADMIN_PASS_MS), cookieOptions(ADMIN_PASS_MS));
}

export const twoFactorStatus = handler(async (req, res) => {
  const record = await twoFactorOf(req.user.id);
  res.json({ enabled: Boolean(record), trusted: Boolean(record && trustedDevice(req, record)), backupCodesLeft: record?.backupCodes.length || 0, emailCode: config.mailEnabled, email: req.user.email });
});

export const sendSetupCode = handler(async (req, res) => {
  if (await twoFactorOf(req.user.id)) throw new TwoFactorError("Google Authenticator is already connected.", 409);
  const code = await newEmailCode(req.user.id);
  await queueSecurityEmail({ email: req.user.email, subject: "Your IP Dokan security code", heading: "Connect Google Authenticator", body: "Use this code on the website to connect Google Authenticator to your account. It expires in 10 minutes. If this was not you, someone else may be signed in to your account: change your password.", code });
  res.json({ sent: true });
});

export const setupTwoFactor = handler(async (req, res) => {
  if (!config.mailEnabled && process.env.NODE_ENV === "production") throw new TwoFactorError("Email is not set up on the server, so Google Authenticator cannot be connected now.", 503);
  const secret = await startSetup(req.user.id, config.mailEnabled ? text(req.body?.emailCode) : null);
  const label = encodeURIComponent(`IP DOKAN:${req.user.email}`);
  const uri = `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent("IP DOKAN")}&algorithm=SHA1&digits=6&period=30`;
  res.set("Cache-Control", "no-store").json({ secret, uri, qr: await QRCode.toDataURL(uri, { margin: 2, width: 240, errorCorrectionLevel: "M" }) });
});

export const enableTwoFactor = handler(async (req, res) => {
  const backupCodes = await finishSetup(req.user.id, text(req.body?.code));
  await giveAdminPass(req, res);
  tell(req.user.email, { subject: "Google Authenticator is on for your IP Dokan account", heading: "Google Authenticator is on", body: "Google Authenticator was just connected to your account. If this was not you, contact IP Dokan support now." });
  res.set("Cache-Control", "no-store").json({ enabled: true, backupCodes });
});

// purpose "admin" opens the admin panel for 12 hours; "purchase" returns a pass for one checkout.
export const verifyTwoFactor = handler(async (req, res) => {
  const { purpose, checkoutId } = req.body || {};
  if (!["admin", "purchase"].includes(purpose)) throw new TwoFactorError("Unknown request.");
  if (purpose === "purchase" && (typeof checkoutId !== "string" || !/^[A-Za-z0-9_-]{8,80}$/.test(checkoutId))) throw new TwoFactorError("Refresh the page and try again.");
  const result = await checkCode(req.user.id, text(req.body?.code));
  if (result.backup) tell(req.user.email, { subject: "A backup code was used on your IP Dokan account", heading: "Backup code used", body: `A backup code was just used on your account. ${result.left} left. If this was not you, contact IP Dokan support now.` });
  if (purpose === "admin") { await giveAdminPass(req, res); return res.json({ verified: true }); }
  if (req.body?.trustDevice === true) res.cookie(DEVICE_COOKIE, makePass("device", [req.user.id, passVersion(await twoFactorOf(req.user.id))], DEVICE_PASS_MS), cookieOptions(DEVICE_PASS_MS));
  res.set("Cache-Control", "no-store").json({ verified: true, purchasePass: makePass("purchase", [req.user.id, checkoutId], PURCHASE_PASS_MS) });
});

export const renewBackupCodes = handler(async (req, res) => {
  await checkCode(req.user.id, text(req.body?.code));
  res.set("Cache-Control", "no-store").json({ backupCodes: await replaceBackupCodes(req.user.id) });
});

// Changing phones: the old app (or a backup code) removes it, then the new phone is connected.
export const disconnectTwoFactor = handler(async (req, res) => {
  await checkCode(req.user.id, text(req.body?.code));
  await removeTwoFactor(req.user.id);
  tell(req.user.email, { subject: "Google Authenticator was removed from your IP Dokan account", heading: "Google Authenticator removed", body: "Google Authenticator was just removed from your account. If this was not you, contact IP Dokan support now." });
  res.json({ enabled: false });
});

// Admin → Users: a customer who lost both the phone and the backup codes. Another admin's can be reset only by an owner.
export const resetUserTwoFactor = handler(async (req, res) => {
  const id = String(req.params.id);
  const user = mongoose.isValidObjectId(id) ? await mongoose.connection.collection("user").findOne({ _id: new mongoose.Types.ObjectId(id) }, { projection: { email: 1 } }) : null;
  if (!user) throw new TwoFactorError("User not found.", 404);
  const email = String(user.email || "").toLowerCase();
  if (config.adminEmails.includes(email)) throw new TwoFactorError("An owner's Google Authenticator can only be reset on the server.", 403);
  if (!req.admin.owner && await AdminEmail.exists({ email })) throw new TwoFactorError("Only the owner can reset another admin's Google Authenticator.", 403);
  const { deletedCount } = await removeTwoFactor(id);
  if (!deletedCount) throw new TwoFactorError("This account has no Google Authenticator connected.", 404);
  console.log(`Google Authenticator reset for user ${id} by admin ${req.admin.email}.`);
  tell(user.email, { subject: "Google Authenticator was reset on your IP Dokan account", heading: "Google Authenticator reset", body: "IP Dokan support reset Google Authenticator on your account. You can turn it on again in your profile. If you did not ask for this, contact support now." });
  res.json({ reset: true });
});
