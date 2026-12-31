import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { config } from "../config/env.js";
import { TwoFactor } from "../models/two-factor.model.js";

// Google Authenticator codes (TOTP, RFC 6238: SHA-1, 6 digits, 30 seconds).
const STEP = 30;
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60_000;
export const ADMIN_PASS_MS = 12 * 60 * 60_000;
export const PURCHASE_PASS_MS = 15 * 60_000;
export const DEVICE_PASS_MS = 30 * 24 * 60 * 60_000;

export class TwoFactorError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

const keyFor = (use) => Buffer.from(hkdfSync("sha256", config.betterAuthSecret, "ipdokan-two-factor", use, 32));
const hash = (use, value) => createHmac("sha256", keyFor(use)).update(value).digest("hex");
const same = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32(buffer) {
  let bits = 0; let value = 0; let out = "";
  for (const byte of buffer) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += BASE32[(value >>> (bits - 5)) & 31]; bits -= 5; }
    value &= (1 << bits) - 1;
  }
  return bits ? out + BASE32[(value << (5 - bits)) & 31] : out;
}

export function codeAt(secret, counter) {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", secret).update(message).digest();
  const offset = digest[19] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

// The time step a code belongs to (one step either side is accepted for slow clocks), or 0.
function matchingCounter(secret, code) {
  const now = Math.floor(Date.now() / 1000 / STEP);
  return [now, now - 1, now + 1].find((counter) => same(codeAt(secret, counter), code)) || 0;
}

// The account id is bound to the encrypted secret, so a secret copied to another account does not open.
function encrypt(userId, secret) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor("secret"), iv).setAAD(Buffer.from(userId));
  const data = Buffer.concat([cipher.update(secret), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}
function decrypt(userId, text) {
  if (!text) return null;
  try {
    const raw = Buffer.from(text, "base64");
    const decipher = createDecipheriv("aes-256-gcm", keyFor("secret"), raw.subarray(0, 12), { authTagLength: 16 }).setAAD(Buffer.from(userId)).setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
  } catch { return null; }
}

export async function twoFactorOf(userId) {
  const record = await TwoFactor.findOne({ userId: String(userId) }).lean();
  return record && decrypt(String(userId), record.secret) ? record : null;
}

// ---- Connecting the app ----

export async function newEmailCode(userId) {
  const id = String(userId);
  await TwoFactor.updateOne({ userId: id }, { $setOnInsert: { userId: id } }, { upsert: true });
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const record = await TwoFactor.findOne({ userId: id }).lean();
  if (record.emailDay === day && record.emailCount >= 10) throw new TwoFactorError("Too many codes were sent today. Try again tomorrow or contact support.", 429);
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const saved = await TwoFactor.updateOne(
    { userId: id, $or: [{ emailSentAt: null }, { emailSentAt: { $lt: new Date(now.getTime() - 60_000) } }] },
    { $set: { emailCode: hash("email", `${id}:${code}`), emailCodeUntil: new Date(now.getTime() + 10 * 60_000), emailSentAt: now, emailDay: day, emailCount: record.emailDay === day ? record.emailCount + 1 : 1 } });
  if (!saved.modifiedCount) throw new TwoFactorError("A code was just sent. Wait one minute before asking for another.", 429);
  return code;
}

// Every try is counted before the code is checked, so parallel requests cannot get extra tries.
async function countTry(id) {
  const now = new Date();
  await TwoFactor.updateOne({ userId: id, lockedUntil: { $lte: now, $ne: null } }, { $set: { lockedUntil: null, failures: 0 } });
  const record = await TwoFactor.findOneAndUpdate({ userId: id, lockedUntil: null, failures: { $lt: MAX_FAILURES } }, { $inc: { failures: 1 } }, { returnDocument: "after" }).lean();
  if (!record) {
    if (await TwoFactor.exists({ userId: id })) throw new TwoFactorError("Too many wrong codes. Try again in 15 minutes.", 429);
    throw new TwoFactorError("Connect Google Authenticator first.", 409);
  }
  if (record.failures >= MAX_FAILURES) await TwoFactor.updateOne({ userId: id }, { $set: { lockedUntil: new Date(now.getTime() + LOCK_MS) } });
  return record;
}
const clearTries = { failures: 0, lockedUntil: null };

// Starts connecting an app. `emailCode` is null only when the server cannot send email (local development).
export async function startSetup(userId, emailCode) {
  const id = String(userId);
  if (await twoFactorOf(id)) throw new TwoFactorError("Google Authenticator is already connected.", 409);
  if (emailCode !== null) {
    const record = await countTry(id);
    if (!record.emailCode || !(record.emailCodeUntil > new Date()) || !same(record.emailCode, hash("email", `${id}:${emailCode}`))) throw new TwoFactorError("That email code is wrong or has expired.");
  }
  const secret = randomBytes(20);
  await TwoFactor.updateOne({ userId: id }, { $set: { userId: id, ...clearTries, emailCode: "", pendingSecret: encrypt(id, secret), pendingUntil: new Date(Date.now() + 15 * 60_000) } }, { upsert: true });
  return base32(secret);
}

function newBackupCodes(id) {
  const plain = Array.from({ length: 10 }, () => base32(randomBytes(7)).slice(0, 10));
  return { plain: plain.map((code) => `${code.slice(0, 5)}-${code.slice(5)}`), hashed: plain.map((code) => hash("backup", `${id}:${code}`)) };
}

export async function finishSetup(userId, code) {
  const id = String(userId);
  if (await twoFactorOf(id)) throw new TwoFactorError("Google Authenticator is already connected.", 409);
  const record = await countTry(id);
  const secret = record.pendingUntil > new Date() ? decrypt(id, record.pendingSecret) : null;
  if (!secret) throw new TwoFactorError("This QR code has expired. Start again.", 409);
  const counter = matchingCounter(secret, String(code));
  if (!counter) throw new TwoFactorError("That code is not right. Enter the newest code from the app.");
  const backup = newBackupCodes(id);
  const saved = await TwoFactor.updateOne({ userId: id, pendingSecret: record.pendingSecret }, { $set: { ...clearTries, secret: record.pendingSecret, pendingSecret: "", pendingUntil: null, enabledAt: new Date(), lastCounter: counter, backupCodes: backup.hashed } });
  if (!saved.modifiedCount) throw new TwoFactorError("This QR code has expired. Start again.", 409);
  return backup.plain;
}

// ---- Checking a code ----

// Accepts a code from the app, or a backup code (each works once). Throws TwoFactorError otherwise.
export async function checkCode(userId, input) {
  const id = String(userId);
  const code = String(input || "").toUpperCase().replace(/[\s-]/g, "");
  if (!/^(\d{6}|[A-Z2-7]{10})$/.test(code)) throw new TwoFactorError("Enter the 6-digit code from Google Authenticator, or a backup code.");
  if (!await twoFactorOf(id)) throw new TwoFactorError("Connect Google Authenticator first.", 409);
  const record = await countTry(id);
  if (code.length === 6) {
    const counter = matchingCounter(decrypt(id, record.secret), code);
    if (!counter) throw new TwoFactorError("That code is not right. Enter the newest code from the app.");
    const used = await TwoFactor.updateOne({ userId: id, secret: record.secret, lastCounter: { $lt: counter } }, { $set: { ...clearTries, lastCounter: counter } });
    if (!used.modifiedCount) {
      await TwoFactor.updateOne({ userId: id, failures: { $gt: 0 } }, { $inc: { failures: -1 }, $set: { lockedUntil: null } });
      throw new TwoFactorError("This code was already used. Wait for the next code in the app (up to 30 seconds).", 409);
    }
    return { backup: false };
  }
  const hashed = hash("backup", `${id}:${code}`);
  const used = await TwoFactor.updateOne({ userId: id, backupCodes: hashed }, { $pull: { backupCodes: hashed }, $set: clearTries });
  if (!used.modifiedCount) throw new TwoFactorError("That backup code is not right or was already used.");
  return { backup: true, left: Math.max(0, record.backupCodes.length - 1) };
}

export async function replaceBackupCodes(userId) {
  const backup = newBackupCodes(String(userId));
  await TwoFactor.updateOne({ userId: String(userId) }, { $set: { backupCodes: backup.hashed } });
  return backup.plain;
}

export const removeTwoFactor = (userId) => TwoFactor.deleteOne({ userId: String(userId) });

// ---- Passes: signed proof that a code was entered, never stored in the database ----

export function makePass(kind, parts, ms) {
  const body = Buffer.from(JSON.stringify([kind, ...parts.map(String), Date.now() + ms])).toString("base64url");
  return `${body}.${hash("pass", body)}`;
}
export function passMatches(pass, kind, parts) {
  const [body, signature] = String(pass || "").split(".");
  if (!body || !signature || !same(signature, hash("pass", body))) return false;
  try {
    const values = JSON.parse(Buffer.from(body, "base64url").toString());
    const until = values.pop();
    return until > Date.now() && JSON.stringify(values) === JSON.stringify([kind, ...parts.map(String)]);
  } catch { return false; }
}
// Removing or reconnecting the app changes this value, which ends older admin passes.
export const passVersion = (record) => String(new Date(record.enabledAt).getTime());
