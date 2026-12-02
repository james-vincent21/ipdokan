// Puts a product's variants in size order, smallest first: 500 MB, 1 GB, 10 GB, 20 GB, 1 TB.
// Data plans (MB/GB/TB) come first, then IP counts (5 IP, 10 IP). Variants whose name has no
// size keep their saved order, after the sized ones.
const UNIT = { MB: 1, GB: 1024, TB: 1024 * 1024 };
const SIZE_RE = /(\d+(?:[.,]\d+)?)\s*(TB|GB|MB|IPs?)\b/i;

function sizeKey(name) {
  const match = String(name || "").match(SIZE_RE);
  if (!match) return null;
  const amount = Number(match[1].replace(",", "."));
  const unit = match[2].toUpperCase();
  if (unit.startsWith("IP")) return [1, amount];
  return [0, amount * UNIT[unit]];
}

export function sortVariantsBySize(variants = []) {
  return variants
    .map((variant, index) => ({ variant, index, key: sizeKey(variant?.name) }))
    .sort((a, b) => {
      if (a.key && b.key) return a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.index - b.index;
      if (a.key) return -1;
      if (b.key) return 1;
      return a.index - b.index;
    })
    .map((item) => item.variant);
}
