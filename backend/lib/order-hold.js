// "On hold": an unpaid (status "pending") order that needs an admin to look at it — a payment that failed,
// came in short, in the wrong coin, or that an admin put aside. Held orders keep their reserved stock and
// are never expired by the background job. The admin then confirms (codes or proxies are delivered) or
// declines (the order is cancelled and its stock goes back).
import { Order } from "../models/order.model.js";
import { notifyAdmins } from "./realtime.js";

// Puts the still-pending orders matching `filter` on hold. Returns how many were held.
export async function holdOrders(filter, reason, { by = "system", notify = true } = {}) {
  const orders = await Order.find({ ...filter, status: "pending" }, { _id: 1, productName: 1, amount: 1, currency: 1, userEmail: 1, onHold: 1 }).lean();
  if (!orders.length) return 0;
  await Order.updateMany({ _id: { $in: orders.map((order) => order._id) }, status: "pending" }, { $set: {
    onHold: true, holdReason: String(reason || "Needs review").slice(0, 500), heldAt: new Date(), heldBy: by,
  } });
  const fresh = orders.filter((order) => !order.onHold);
  if (notify && fresh.length) {
    const total = fresh.reduce((sum, order) => sum + (order.amount || 0), 0);
    notifyAdmins({
      type: "admin-order-hold",
      title: "Order on hold — review payment",
      message: `${fresh.map((order) => order.productName).join(", ")} · ${fresh[0].currency === "BDT" ? "৳" : "$"}${total.toFixed(2)} · ${reason}${fresh[0].userEmail ? ` · ${fresh[0].userEmail}` : ""}`,
      link: "/admin",
    });
  }
  console.warn(`Orders put on hold (${orders.map((order) => order._id).join(",")}): ${reason}`);
  return orders.length;
}
