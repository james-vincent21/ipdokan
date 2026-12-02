import { config } from "../config/env.js";

// Prices are charged in whole units: any fraction rounds up (৳60.50 → ৳61, $4.20 → $5).
// Rounding to cents first keeps float noise (60.000000001) from adding a whole unit.
export const wholePrice = (value) => Math.max(0, Math.ceil(Math.round((Number(value) || 0) * 100) / 100));

// Service + additional fee added on top of every order's product price. The customer pays `total`.
// subtotal, fee and total are all whole numbers, so the gateways charge a round figure.
// The same rounding runs in lib/service-fee.js so the checkout shows exactly what the gateway charges.
export function withServiceFee(subtotal, percent = config.serviceFeePercent) {
  const base = wholePrice(subtotal);
  const serviceFee = wholePrice(base * percent / 100);
  return { subtotal: base, serviceFee, total: base + serviceFee };
}
