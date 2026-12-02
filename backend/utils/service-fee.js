import { config } from "../config/env.js";

const roundMoney = (value) => Math.round((Number(value) || 0) * 100) / 100;

// Taka prices are charged in whole taka: any fraction rounds up (৳60.50 → ৳61).
// Rounding to paisa first keeps float noise (60.000000001) from adding a whole taka.
export const wholePrice = (value) => Math.max(0, Math.ceil(roundMoney(value)));

// BDT amounts round up to whole taka; USD (and anything else) keeps cents.
export const roundPrice = (value, currency) => (currency === "BDT" ? wholePrice(value) : roundMoney(value));

// Service + additional fee added on top of every order's product price. The customer pays `total`.
// In BDT the subtotal, fee and total are all whole taka, so the gateways charge a round figure.
// The same rounding runs in lib/service-fee.js so the checkout shows exactly what the gateway charges.
export function withServiceFee(subtotal, percent = config.serviceFeePercent, currency = "USD") {
  const base = roundPrice(subtotal, currency);
  const serviceFee = roundPrice(base * percent / 100, currency);
  return { subtotal: base, serviceFee, total: roundMoney(base + serviceFee) };
}
