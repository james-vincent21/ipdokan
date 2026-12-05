import mongoose from "mongoose";
import { createHmac, randomBytes } from "node:crypto";
import { Order } from "../models/order.model.js";
import { BinanceClaim } from "../models/binance-claim.model.js";
import { config } from "../config/env.js";
import { PENDING_ORDER_EXPIRY_MS, fulfillPaidOrder } from "./store.controller.js";
import { holdOrders } from "../lib/order-hold.js";

// Binance Pay with a personal Pay ID (no merchant account):
// 1. The customer picks Binance Pay; the pending orders get a shared reference and the customer is sent
//    to /pay/binance?ref=…, which shows the Pay ID, the QR and the exact amount in USDT.
// 2. After paying in the Binance app, the customer enters the Binance Pay order id (transaction id).
// 3. The server reads the account's Pay history with a read-only API key
//    (GET /sapi/v1/pay/transactions) and accepts the payment only if that transaction was received
//    after checkout began, in a USD stablecoin, for at least the order total, and was never used before.
// Docs: https://developers.binance.com/docs/pay/rest-api/Get-Pay-Trade-History

const STABLECOINS = new Set(["USDT", "USDC", "FDUSD"]);
const ORDER_HOLD_MS = 2 * 60 * 60 * 1000;
// Binance Pay order ids are long digit strings; letters are allowed in case the format changes.
const TRANSACTION_ID = /^[A-Za-z0-9_-]{6,64}$/;
const roundMoney = (value) => Math.round(value * 100) / 100;

class BinanceError extends Error {}

async function binanceSigned(path, params = {}) {
  const query = new URLSearchParams({ ...params, recvWindow: "10000", timestamp: String(Date.now()) }).toString();
  const signature = createHmac("sha256", config.binanceApiSecret).update(query).digest("hex");
  let response;
  try {
    response = await fetch(`${config.binanceApiBase}${path}?${query}&signature=${signature}`, {
      headers: { "X-MBX-APIKEY": config.binanceApiKey },
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) { throw new BinanceError(`Binance is unreachable: ${error.message}`); }
  let result = null;
  try { result = await response.json(); } catch { /* Non-JSON body. */ }
  if (!response.ok) throw new BinanceError(`Binance ${path} failed: ${result?.msg || `HTTP ${response.status}`} (code ${result?.code ?? "?"})`);
  return result;
}

// Binance Pay transactions in [startTime, now], newest first, at most 100 per call.
async function payTransactions(startTime) {
  const result = await binanceSigned("/sapi/v1/pay/transactions", { startTime: String(startTime), endTime: String(Date.now()), limit: "100" });
  if (result?.code && String(result.code) !== "000000") throw new BinanceError(`Binance Pay history failed: ${result.message || result.code}`);
  return Array.isArray(result?.data) ? result.data : [];
}

// Amount received in a USD stablecoin (fundsDetail lists what was actually paid when it differs).
function receivedUsd(transaction) {
  const parts = Array.isArray(transaction.fundsDetail) && transaction.fundsDetail.length ? transaction.fundsDetail : [{ currency: transaction.currency, amount: transaction.amount }];
  let total = 0;
  for (const part of parts) {
    const currency = String(part.currency || "").toUpperCase();
    const amount = Number(part.amount);
    if (!STABLECOINS.has(currency) || !Number.isFinite(amount)) return { usd: 0, currency };
    total += amount;
  }
  return { usd: total, currency: String(parts[0].currency || "").toUpperCase() };
}

function publicSettings() {
  return { payId: config.binancePayId, name: config.binancePayName, qr: config.binancePayQr };
}

function readOrderIds(body) {
  const orderIds = Array.isArray(body?.orderIds) ? body.orderIds : (body?.orderId ? [body.orderId] : []);
  if (!orderIds.length || orderIds.length > 100 || orderIds.some((id) => !mongoose.isValidObjectId(id))) return null;
  return [...new Set(orderIds.map(String))];
}

// POST /api/payments/binance/create  { orderIds }  →  { url }
export async function createBinancePayment(req, res, next) {
  try {
    if (!config.binanceEnabled) return res.status(503).json({ error: "Binance Pay is not configured on the server." });
    const orderIds = readOrderIds(req.body);
    if (!orderIds) return res.status(400).json({ error: "Valid order ids are required." });
    const orders = await Order.find({ _id: { $in: orderIds }, userId: req.user.id, status: "pending" });
    if (orders.length !== orderIds.length) return res.status(404).json({ error: "One or more pending orders were not found." });
    if (orders.some((order) => order.currency !== "USD")) return res.status(400).json({ error: "Binance Pay payments are made in USD. Choose Binance Pay before placing the order." });
    if (orders.some((order) => order.createdAt < new Date(Date.now() - PENDING_ORDER_EXPIRY_MS))) return res.status(409).json({ error: "This order has expired. Please place the order again." });
    const total = roundMoney(orders.reduce((sum, order) => sum + order.amount, 0));
    if (!(total > 0)) return res.status(400).json({ error: "The order total must be greater than zero." });
    const ref = `bnp_${Date.now().toString(36)}_${randomBytes(5).toString("hex")}`;
    await Order.updateMany({ _id: { $in: orderIds }, userId: req.user.id, status: "pending" }, { $set: {
      binancePayRef: ref, paymentStartedAt: new Date(), paymentHoldUntil: new Date(Date.now() + ORDER_HOLD_MS),
    } });
    console.log(`Binance Pay started: ref=${ref} amount=${total} USD orders=${orderIds.join(",")}`);
    res.json({ url: `${config.frontendOrigin}/pay/binance?ref=${encodeURIComponent(ref)}` });
  } catch (error) { next(error); }
}

async function ordersOf(ref, userId) {
  if (typeof ref !== "string" || !/^bnp_[a-z0-9_]{6,40}$/.test(ref)) return [];
  return Order.find({ binancePayRef: ref, userId });
}

// GET /api/payments/binance/:ref  →  what to pay and where
export async function binancePaymentInfo(req, res, next) {
  try {
    if (!config.binanceEnabled) return res.status(503).json({ error: "Binance Pay is not configured on the server." });
    const orders = await ordersOf(req.params.ref, req.user.id);
    if (!orders.length) return res.status(404).json({ error: "Payment not found." });
    const total = roundMoney(orders.reduce((sum, order) => sum + order.amount, 0));
    const status = orders.some((order) => order.status === "pending" && order.onHold) ? "on_hold"
      : orders.every((order) => order.status === "paid") ? "paid"
      : orders.some((order) => order.status === "cancelled") ? "cancelled"
      : orders.some((order) => order.status === "processing" || order.status === "paid") ? "processing" : "pending";
    const holdUntil = Math.max(...orders.map((order) => new Date(order.paymentHoldUntil || 0).getTime()));
    res.json({
      ...publicSettings(),
      ref: req.params.ref,
      amount: total.toFixed(2),
      currency: "USDT",
      status,
      expiresAt: holdUntil ? new Date(holdUntil).toISOString() : null,
      orders: orders.map((order) => ({ id: String(order._id), productName: order.productName, variantName: order.variantName || "", quantity: order.quantity || 1, amount: order.amount, status: order.status })),
    });
  } catch (error) { next(error); }
}

// POST /api/payments/binance/:ref/confirm  { transactionId }
export async function confirmBinancePayment(req, res, next) {
  try {
    if (!config.binanceEnabled) return res.status(503).json({ error: "Binance Pay is not configured on the server." });
    const transactionId = typeof req.body?.transactionId === "string" ? req.body.transactionId.trim() : "";
    if (!TRANSACTION_ID.test(transactionId)) return res.status(400).json({ error: "Enter the Binance Pay Order ID from your payment receipt." });
    const ref = req.params.ref;
    const orders = await ordersOf(ref, req.user.id);
    if (!orders.length) return res.status(404).json({ error: "Payment not found." });
    if (orders.every((order) => order.status === "paid")) return res.json({ status: "paid" });
    if (orders.some((order) => order.status === "cancelled")) return res.status(409).json({ error: "This order was cancelled. Contact support if you already paid." });
    const pending = orders.filter((order) => order.status === "pending");
    if (!pending.length) return res.json({ status: "processing" });
    if (await BinanceClaim.exists({ transactionId })) return res.status(409).json({ error: "This Binance Pay Order ID has already been used." });

    const total = roundMoney(pending.reduce((sum, order) => sum + order.amount, 0));
    // A little before checkout began, in case the clocks differ.
    const since = Math.min(...pending.map((order) => new Date(order.paymentStartedAt || order.createdAt).getTime())) - 10 * 60 * 1000;
    let transactions;
    try { transactions = await payTransactions(since); }
    catch (error) {
      console.error(`Binance Pay check failed for ref=${ref}:`, error.message);
      return res.status(502).json({ error: "Could not check Binance right now. Please try again in a minute." });
    }
    const transaction = transactions.find((item) => String(item.transactionId) === transactionId || String(item.orderId || "") === transactionId);
    if (!transaction) return res.status(404).json({ error: "We could not find this payment yet. Check the Order ID, wait a minute and try again." });
    if (Number(transaction.amount) <= 0) return res.status(400).json({ error: "That transaction is not a payment to IP DOKAN." });
    if (Number(transaction.transactionTime) < since) return res.status(400).json({ error: "That payment was made before this checkout." });
    const received = receivedUsd(transaction);
    // Real money came in but not in a stablecoin or not enough: the transaction is claimed for this order
    // (so it cannot pay for another one) and an admin decides.
    const problem = !(received.usd > 0) ? `paid in ${received.currency || transaction.currency} (${Math.abs(Number(transaction.amount))}), not USDT`
      : received.usd + 0.009 < total ? `paid ${received.usd} ${received.currency}, order needs ${total.toFixed(2)} USDT` : "";
    if (problem) {
      try { await BinanceClaim.create({ transactionId, ref, userId: String(req.user.id), amount: received.usd, currency: received.currency || String(transaction.currency || "") }); }
      catch (error) { if (error?.code === 11000) return res.status(409).json({ error: "This Binance Pay Order ID has already been used." }); throw error; }
      await Order.updateMany({ binancePayRef: ref, status: "pending" }, { $set: { binanceTransactionId: transactionId, binancePayCurrency: received.currency || String(transaction.currency || "") } });
      await holdOrders({ binancePayRef: ref }, `Binance Pay ${transactionId}: ${problem}`);
      return res.status(202).json({ status: "on_hold", error: `We received your payment, but it was ${problem}. Your order is on hold and our team will review it shortly.` });
    }

    // Claim the transaction first: the unique index stops it paying for two checkouts.
    try { await BinanceClaim.create({ transactionId, ref, userId: String(req.user.id), amount: received.usd, currency: received.currency }); }
    catch (error) {
      if (error?.code === 11000) return res.status(409).json({ error: "This Binance Pay Order ID has already been used." });
      throw error;
    }
    await Order.updateMany({ binancePayRef: ref, status: "pending" }, { $set: { binanceTransactionId: transactionId, binancePayCurrency: received.currency } });
    for (const order of pending) {
      try { await fulfillPaidOrder(String(order._id), { method: "binance", reference: transactionId }); }
      catch (error) { console.error(`Binance Pay fulfilment failed for order ${order._id}:`, error.message); }
    }
    console.log(`Binance Pay completed: ref=${ref} tx=${transactionId} ${received.usd} ${received.currency}`);
    const after = await Order.find({ binancePayRef: ref }, { status: 1 }).lean();
    res.json({ status: after.every((order) => order.status === "paid") ? "paid" : "processing" });
  } catch (error) { next(error); }
}
