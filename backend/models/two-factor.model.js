import mongoose from "mongoose";

// Google Authenticator (TOTP) for one account. Secrets are encrypted and codes are kept as hashes (lib/two-factor.js).
const twoFactorSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  secret: { type: String, default: "" }, // set once the first code from the app was confirmed
  pendingSecret: { type: String, default: "" },
  pendingUntil: { type: Date, default: null },
  enabledAt: { type: Date, default: null },
  lastCounter: { type: Number, default: 0 }, // 30-second step of the last accepted code: a code works once
  backupCodes: { type: [String], default: [] },
  failures: { type: Number, default: 0 },
  lockedUntil: { type: Date, default: null },
  // Code emailed before the app can be connected.
  emailCode: { type: String, default: "" },
  emailCodeUntil: { type: Date, default: null },
  emailSentAt: { type: Date, default: null },
  emailDay: { type: String, default: "" },
  emailCount: { type: Number, default: 0 },
}, { timestamps: true });

export const TwoFactor = mongoose.models.TwoFactor || mongoose.model("TwoFactor", twoFactorSchema);
