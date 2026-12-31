import mongoose from "mongoose";

// Links to other websites that may be shown on the site. Only an owner (ADMIN_EMAILS) can approve one.
// `signature` is made with a server secret, so an "approved" record written straight into the database is ignored.
const approvedLinkSchema = new mongoose.Schema({
  url: { type: String, required: true, unique: true, maxlength: 2000 },
  status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
  requestedBy: { type: String, default: "", lowercase: true, trim: true },
  place: { type: String, default: "", maxlength: 200 },
  decidedBy: { type: String, default: "", lowercase: true, trim: true },
  decidedAt: { type: Date, default: null },
  signature: { type: String, default: "" },
}, { timestamps: true });

export const ApprovedLink = mongoose.models.ApprovedLink || mongoose.model("ApprovedLink", approvedLinkSchema);
