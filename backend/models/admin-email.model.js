import mongoose from "mongoose";

const adminEmailSchema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true, unique: true, maxlength: 254 },
  addedBy: { type: String, default: "", lowercase: true, trim: true },
  // Admin panel sections this admin can open (see lib/admin-permissions.js). Not set = every section,
  // for admins added before permissions existed.
  permissions: { type: [String], default: undefined },
}, { timestamps: true, collection: "adminemails" });

export const AdminEmail = mongoose.models.AdminEmail || mongoose.model("AdminEmail", adminEmailSchema);
