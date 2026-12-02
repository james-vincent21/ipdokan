import { config } from "../config/env.js";
import { AdminEmail } from "../models/admin-email.model.js";
import { PERMISSION_KEYS, permissionsOf } from "../lib/admin-permissions.js";

// Sets req.admin = { email, owner, permissions }. Owners (ADMIN_EMAILS) have every permission.
export async function requireAdmin(req, res, next) {
  const email = String(req.user?.email || "").toLowerCase();
  if (!email) return res.status(403).json({ error: "Admin access required." });
  try {
    if (config.adminEmails.includes(email)) {
      req.admin = { email, owner: true, permissions: [...PERMISSION_KEYS] };
      return next();
    }
    const entry = await AdminEmail.findOne({ email }).lean();
    if (entry) {
      req.admin = { email, owner: false, permissions: permissionsOf(entry) };
      return next();
    }
    if (!config.adminEmails.length && !(await AdminEmail.exists({}))) return res.status(503).json({ error: "Admin access is not configured. Add the first admin email to ADMIN_EMAILS, then manage admins in the panel." });
    return res.status(403).json({ error: "Admin access required." });
  } catch (error) { next(error); }
}

// Allows the request when the admin has any of the given permissions.
export function requirePermission(...keys) {
  return (req, res, next) => {
    if (keys.some((key) => req.admin?.permissions?.includes(key))) return next();
    res.status(403).json({ error: "You do not have access to this section of the admin panel." });
  };
}
