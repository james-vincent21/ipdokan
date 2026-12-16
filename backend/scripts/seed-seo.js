// Gives the products their SEO page addresses (slugs) from the SEO sheet, e.g. "9Proxy IP" → /product/9proxy-ip.
// Old /product/<id> links then redirect to the new address. Safe to run again: products that already
// have a slug are left alone.
//
//   node backend/scripts/seed-seo.js              show what would change (nothing is saved)
//   node backend/scripts/seed-seo.js --apply      save the slugs
//   node backend/scripts/seed-seo.js --apply --fix-names   also correct product names and brands as in the sheet
//                                                          (for example "Loki Proxy GB" → "LokiProxy GB")
import mongoose from "mongoose";
import { connectDatabase } from "../config/database.js";
import { Product } from "../models/product.model.js";
import { PROXY_TYPE_REDIRECTS, SEO_PRODUCTS } from "../../lib/seo-content.mjs";

const apply = process.argv.includes("--apply");
const fixNames = process.argv.includes("--fix-names");

function matches(product, rule) {
  if (rule.proxyType) return product.source === "myproxyapi" && product.supplierCategory === rule.proxyType;
  if (rule.name && !rule.name.test(product.name)) return false;
  if (rule.notName && rule.notName.test(product.name)) return false;
  return Boolean(rule.name);
}

async function run() {
  await connectDatabase();
  const products = await Product.find({}, { name: 1, brand: 1, slug: 1, source: 1, supplierCategory: 1, active: 1 }).lean();
  const taken = new Set(products.map((product) => product.slug).filter(Boolean));
  let changes = 0;
  for (const [slug, entry] of Object.entries(SEO_PRODUCTS)) {
    const found = products.filter((product) => matches(product, entry.match));
    // Prefer an active product when more than one matches.
    const product = found.find((item) => item.active !== false) || found[0];
    if (!product) { console.log(`– ${slug}: no matching product`); continue; }
    if (found.length > 1) console.log(`! ${slug}: ${found.length} products match (${found.map((item) => item.name).join(", ")}); using "${product.name}"`);
    const update = {};
    if (!product.slug && !taken.has(slug)) update.slug = slug;
    else if (product.slug !== slug) console.log(`  ${slug}: "${product.name}" keeps its slug "${product.slug || "(none)"}"${taken.has(slug) && product.slug !== slug ? `; "${slug}" is used by another product` : ""}`);
    if (fixNames && entry.name && product.name !== entry.name) update.name = entry.name;
    if (fixNames && entry.brand && (product.brand || "") !== entry.brand) update.brand = entry.brand;
    if (!Object.keys(update).length) { console.log(`✓ ${slug}: "${product.name}" up to date`); continue; }
    changes += 1;
    console.log(`${apply ? "→" : "would set"} ${slug}: "${product.name}" ${JSON.stringify(update)}`);
    if (update.slug) taken.add(update.slug);
    if (apply) await Product.updateOne({ _id: product._id }, { $set: update });
  }
  for (const [type, path] of Object.entries(PROXY_TYPE_REDIRECTS)) {
    const product = products.find((item) => item.source === "myproxyapi" && item.supplierCategory === type);
    if (product) console.log(`↪ "${product.name}" (/product/${product._id}) redirects to ${path}`);
  }
  console.log(apply ? `Done: ${changes} product(s) updated.` : `${changes} product(s) would change. Run again with --apply to save.`);
}

run().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());
