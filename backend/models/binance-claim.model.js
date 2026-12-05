import mongoose from "mongoose";

// One row per Binance Pay transaction that has paid for something. The unique index makes sure a
// transaction id can only ever be used once, even when two requests race.
const binanceClaimSchema = new mongoose.Schema({
  transactionId: { type: String, required: true, unique: true },
  ref: { type: String, default: "" },
  userId: { type: String, default: "" },
  amount: { type: Number, default: 0 },
  currency: { type: String, default: "" },
}, { timestamps: true });

export const BinanceClaim = mongoose.models.BinanceClaim || mongoose.model("BinanceClaim", binanceClaimSchema);
