import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  userName: { type: String, default: "" },
  userEmail: { type: String, default: "" },
  productId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  productName: { type: String, required: true },
  codeNumber: { type: String, required: true },
  variantId: { type: mongoose.Schema.Types.ObjectId, default: null },
  variantName: { type: String, default: "" },
  invoiceId: { type: String, default: "", unique: true, sparse: true },
  // amount = subtotal (product price × quantity) − discount + serviceFee. amount is what the customer pays.
  amount: { type: Number, required: true, min: 0 },
  subtotal: { type: Number, default: 0, min: 0 },
  serviceFee: { type: Number, default: 0, min: 0 },
  serviceFeePercent: { type: Number, default: 0, min: 0 },
  // Coupon: `discount` is taken off the subtotal before the service fee is added.
  couponId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  couponCode: { type: String, default: "" },
  discount: { type: Number, default: 0, min: 0 },
  // Shared by every order placed in one checkout (one "Buy now" or one cart).
  checkoutId: { type: String, default: "", index: true },
  currency: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1, default: 1 },
  stripeCheckoutSessionId: { type: String, default: "", index: true },
  paymentIntentId: { type: String, default: "" },
  paymentMethod: { type: String, enum: ["", "stripe", "demo", "zinipay", "cryptomus", "wallet", "binance"], default: "" },
  // Set when the order is claimed for a wallet payment, so it cannot be paid from the wallet twice.
  walletTransactionId: { type: String, default: "", index: true },
  paymentReference: { type: String, default: "" },
  // ZiniPay: one val_id is shared by every order paid in the same checkout.
  zinipayValId: { type: String, default: "", index: true },
  zinipayInvoiceId: { type: String, default: "", index: true },
  zinipayTransactionId: { type: String, default: "" },
  zinipayPaymentChannel: { type: String, default: "" },
  // Cryptomus: one order_id is shared by every order paid in the same checkout.
  cryptomusOrderId: { type: String, default: "", index: true },
  cryptomusUuid: { type: String, default: "" },
  cryptomusTxid: { type: String, default: "" },
  cryptomusPayerCurrency: { type: String, default: "" },
  // Binance Pay: one reference is shared by every order paid in the same checkout; the Binance Pay
  // order (transaction) id the customer entered is saved once it is verified.
  binancePayRef: { type: String, default: "", index: true },
  binanceTransactionId: { type: String, default: "" },
  binancePayCurrency: { type: String, default: "" },
  // Set when the customer is sent to a payment page, so the order is not expired while they pay.
  paymentStartedAt: { type: Date, default: null },
  // Crypto payments need longer (blockchain confirmations); the order is kept until this time.
  paymentHoldUntil: { type: Date, default: null },
  status: { type: String, enum: ["pending", "processing", "paid", "cancelled"], default: "pending", index: true },
  // On hold: a pending order an admin must confirm (deliver) or decline (cancel + restock), for example a
  // payment that failed or came in short. Held orders are never expired automatically (lib/order-hold.js).
  onHold: { type: Boolean, default: false, index: true },
  holdReason: { type: String, default: "" },
  heldAt: { type: Date, default: null },
  heldBy: { type: String, default: "" },
  // Set when the gateway reported a failed or wrong payment, or an admin declined the order.
  paymentFailure: { type: String, default: "" },
  deliveredCode: { type: String, default: "" },
  deliveredCodes: { type: [String], default: [], index: true },
  paidAt: { type: Date, default: null },
  // Supplier (MyProxyApi) fulfilment. One supplier order is placed per unit of quantity.
  source: { type: String, enum: ["manual", "myproxyapi"], default: "manual", index: true },
  whitelistIp: { type: String, default: "" },
  // Snapshot of the plan at purchase time, so later product edits do not change what is ordered.
  supplierPlan: {
    planId: { type: Number, default: null },
    period: { type: String, default: "" },
    locations: { type: String, default: "" },
    protocol: { type: String, default: "http" },
    planName: { type: String, default: "" },
  },
  supplierCostUsd: { type: Number, default: 0 },
  supplierOrders: { type: [{
    orderId: { type: String, required: true },
    planName: { type: String, default: "" },
    priceUsd: { type: Number, default: 0 },
    startTime: { type: String, default: "" },
    endTime: { type: String, default: "" },
    proxies: { type: [String], default: [] },
    details: { type: mongoose.Schema.Types.Mixed, default: null },
    placedAt: { type: Date, default: Date.now },
  }], default: [] },
  // Renewal orders: the paid order whose supplier orders this one extends (null for normal orders).
  renewOf: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  // Supplier orders already extended by this renewal, saved one by one so a retry never extends twice.
  supplierRenewals: { type: [{
    orderId: { type: String, required: true },
    endTime: { type: String, default: "" },
    priceUsd: { type: Number, default: 0 },
    extendedAt: { type: Date, default: Date.now },
  }], default: [] },
  // On the renewed (original) order: when it was last renewed.
  lastRenewedAt: { type: Date, default: null },
  supplierError: { type: String, default: "" },
  // Set when the last supplier call may have created an order we have no record of.
  supplierUncertain: { type: Boolean, default: false },
  supplierLockUntil: { type: Date, default: null },
  // Orders were placed but their proxy list was not ready yet; a background job keeps checking.
  supplierDeliveryPending: { type: Boolean, default: false, index: true },
  supplierCheckedAt: { type: Date, default: null },
  // Last time the proxy username/password was changed through the supplier (used for a short cooldown).
  credentialsChangedAt: { type: Date, default: null },
  protocolChangedAt: { type: Date, default: null },
}, { timestamps: true });

export const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);
