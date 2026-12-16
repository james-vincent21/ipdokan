// Sections of the admin panel. Each admin added in the panel is given some of these;
// admins set in the environment (ADMIN_EMAILS) always have all of them.
export const ADMIN_PERMISSIONS = [
  { key: "overview", label: "Overview", note: "Sales stats, revenue chart, wallet top-ups, dev mode" },
  { key: "products", label: "Products", note: "Add, edit and delete products, stock and codes" },
  { key: "orders", label: "Orders", note: "See orders, confirm payments, cancel and delete" },
  { key: "users", label: "Users", note: "Customer list, wallet credit, ban and delete" },
  { key: "activity", label: "Activity", note: "Customer activity log" },
  { key: "coupons", label: "Coupons", note: "Create and manage discount coupons" },
  { key: "reviews", label: "Reviews", note: "Reply to and delete product comments" },
  { key: "product_history", label: "Product history", note: "Log of product changes" },
  { key: "blogs", label: "Blogs", note: "Write, edit and publish blog posts" },
  { key: "seo", label: "SEO", note: "Titles, meta descriptions, keywords, canonical, schema and page text" },
  { key: "admins", label: "Admins", note: "Add admins and choose what they can see" },
];

export const PERMISSION_KEYS = ADMIN_PERMISSIONS.map((item) => item.key);

// Keeps only known keys, without duplicates, in the order above.
export function cleanPermissions(input) {
  const wanted = new Set(Array.isArray(input) ? input.filter((key) => typeof key === "string") : []);
  return PERMISSION_KEYS.filter((key) => wanted.has(key));
}

// Admins added before permissions existed have none stored: they keep full access.
export function permissionsOf(adminEntry) {
  return Array.isArray(adminEntry?.permissions) ? cleanPermissions(adminEntry.permissions) : [...PERMISSION_KEYS];
}
