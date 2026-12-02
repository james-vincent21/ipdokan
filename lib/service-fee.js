// Mirrors backend/utils/service-fee.js so the checkout shows exactly what the payment gateway charges.
// The percent comes from the API (/api/payments/mode or /api/proxies); 5 is only the fallback while it loads.
export const DEFAULT_SERVICE_FEE_PERCENT = 5;

const roundMoney = (value) => Math.round((Number(value) || 0) * 100) / 100;

// Taka prices are charged in whole taka: any fraction rounds up (৳60.50 → ৳61). USD keeps cents.
export const wholePrice = (value) => Math.max(0, Math.ceil(roundMoney(value)));
export const roundPrice = (value, currency) => (currency === "BDT" ? wholePrice(value) : roundMoney(value));

export function withServiceFee(subtotal, percent = DEFAULT_SERVICE_FEE_PERCENT, currency = "USD") {
  const base = roundPrice(subtotal, currency);
  const serviceFee = roundPrice(base * percent / 100, currency);
  return { subtotal: base, serviceFee, total: roundMoney(base + serviceFee) };
}

// Each cart line becomes its own order with its own rounded fee, so the cart total is summed per line.
export function sumWithServiceFee(lineSubtotals, percent = DEFAULT_SERVICE_FEE_PERCENT, currency = "USD") {
  return lineSubtotals.reduce((sum, value) => {
    const line = withServiceFee(value, percent, currency);
    return { subtotal: roundMoney(sum.subtotal + line.subtotal), serviceFee: roundMoney(sum.serviceFee + line.serviceFee), total: roundMoney(sum.total + line.total) };
  }, { subtotal: 0, serviceFee: 0, total: 0 });
}
