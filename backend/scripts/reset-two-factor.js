// Run on the server when an owner lost both the phone and the backup codes:
//   node backend/scripts/reset-two-factor.js owner@example.com
import mongoose from "mongoose";
import { connectDatabase } from "../config/database.js";
import { removeTwoFactor } from "../lib/two-factor.js";

const email = String(process.argv[2] || "").trim().toLowerCase();
if (!email) { console.error("Usage: node backend/scripts/reset-two-factor.js <email>"); process.exit(1); }
await connectDatabase();
const user = await mongoose.connection.collection("user").findOne({ email }, { projection: { _id: 1 } });
if (!user) { console.error("No account has this email."); process.exit(1); }
const { deletedCount } = await removeTwoFactor(user._id);
console.log(deletedCount ? "Google Authenticator removed. Open the admin panel to connect it again." : "This account has no Google Authenticator connected.");
process.exit(0);
