import "server-only";
import { randomUUID } from "node:crypto";
import { authOrigin } from "@/server/auth";
import { isUuid } from "@/server/customer";
import { CommerceError } from "./cart";
import { expireOrder, inTransaction, settleReservation } from "./reservations.mjs";
import { getDatabase } from "@/server/db";

export function sandboxEnabled() {
  return process.env.PAYMENT_PROVIDER === "sandbox" &&
    ["127.0.0.1", "localhost"].includes(new URL(authOrigin()).hostname);
}

export async function lockedOrder(client, id, userId) {
  if (!isUuid(id)) return null;
  const { rows } = await client.query(`
    SELECT id, status, total_irr, expires_at <= now() AS due
    FROM commerce.orders WHERE id = $1 AND ($2::text IS NULL OR user_id = $2) FOR UPDATE
  `, [id, userId ?? null]);
  return rows[0] ?? null;
}

export async function startSandbox(client, order) {
  if (!sandboxEnabled()) throw new CommerceError("PAYMENT_UNAVAILABLE", 503);
  const { rows: [existing] } = await client.query(`
    SELECT authority, status FROM commerce.payments
    WHERE order_id = $1 AND status IN ('pending', 'review')
    ORDER BY (status = 'review') DESC LIMIT 1
  `, [order.id]);
  if (existing?.status === "review") throw new CommerceError("PAYMENT_REVIEW");
  if (existing) return existing.authority;

  const authority = randomUUID();
  const { rows: [payment] } = await client.query(`
    INSERT INTO commerce.payments (order_id, provider, authority, amount_irr)
    VALUES ($1, 'sandbox', $2, $3) RETURNING id
  `, [order.id, authority, order.total_irr]);
  await client.query(`
    INSERT INTO commerce.sandbox_payments (authority, payment_id, amount_irr)
    VALUES ($1, $2, $3)
  `, [authority, payment.id, order.total_irr]);
  return authority;
}

export async function cancelPendingOrder(client, order) {
  if (order.status !== "pending" || order.due) throw new CommerceError("ORDER_NOT_PENDING");
  // A paid attempt still awaiting a callback will be routed to review after cancellation.
  const { rowCount } = await client.query(
    "SELECT id FROM commerce.payments WHERE order_id = $1 AND status = 'review'", [order.id],
  );
  if (rowCount) throw new CommerceError("PAYMENT_REVIEW");
  await settleReservation(client, order.id, false);
  await client.query("UPDATE commerce.orders SET status = 'cancelled' WHERE id = $1", [order.id]);
}

export async function resumePayment(userId, orderId, cancel) {
  return inTransaction(getDatabase(), async (client) => {
    const order = await lockedOrder(client, orderId, userId);
    if (!order) throw new CommerceError("NOT_FOUND", 404);
    await expireOrder(client, order);
    if (order.status !== "pending" || order.due) return { orderId };

    if (cancel) {
      await cancelPendingOrder(client, order);
      return { orderId };
    }
    return { orderId, paymentUrl: `/payment/sandbox/${await startSandbox(client, order)}` };
  });
}

// The sandbox ledger is the provider's source of truth. Callback query parameters only route the request.
async function sandboxReceipt(client, authority) {
  const { rows } = await client.query(`
    SELECT outcome, amount_irr, reference FROM commerce.sandbox_payments WHERE authority = $1
  `, [authority]);
  return rows[0] ?? null;
}

export async function sandboxPage(authority, userId) {
  if (!sandboxEnabled() || !isUuid(authority)) return null;
  const { rows } = await getDatabase().query(`
    SELECT s.authority, s.amount_irr, s.outcome, o.id AS order_id, o.status
    FROM commerce.sandbox_payments s JOIN commerce.payments p ON p.id = s.payment_id
    JOIN commerce.orders o ON o.id = p.order_id
    WHERE s.authority = $1 AND o.user_id = $2
  `, [authority, userId]);
  return rows[0] ?? null;
}

export async function submitSandbox(authority, userId, outcome) {
  if (!["paid", "failed", "cancelled"].includes(outcome) || !await sandboxPage(authority, userId)) {
    throw new CommerceError("NOT_FOUND", 404);
  }
  await getDatabase().query(`
    UPDATE commerce.sandbox_payments SET outcome = $2, reference = $3
    WHERE authority = $1 AND outcome = 'pending'
  `, [authority, outcome, outcome === "paid" ? randomUUID() : null]);
}

export async function reconcilePayment(authority) {
  if (!sandboxEnabled() || !isUuid(authority)) return null;
  const db = getDatabase();
  const { rows: [lookup] } = await db.query(
    "SELECT order_id FROM commerce.payments WHERE provider = 'sandbox' AND authority = $1", [authority],
  );
  if (!lookup) return null;
  return inTransaction(db, async (client) => {
    const order = await lockedOrder(client, lookup.order_id);
    const { rows: [payment] } = await client.query(`
      SELECT id, status, amount_irr FROM commerce.payments
      WHERE provider = 'sandbox' AND authority = $1 FOR UPDATE
    `, [authority]);
    await expireOrder(client, order);
    if (["paid", "review"].includes(payment.status)) return order.id;
    const receipt = await sandboxReceipt(client, authority);
    if (!receipt || receipt.outcome === "pending") return order.id;

    if (receipt.outcome !== "paid") {
      await client.query("UPDATE commerce.payments SET status = 'failed' WHERE id = $1", [payment.id]);
      return order.id;
    }

    const valid = receipt.reference && receipt.amount_irr === payment.amount_irr && payment.amount_irr === order.total_irr;
    const sold = valid && order.status === "pending" && !order.due &&
      await settleReservation(client, order.id, true);
    const reason = sold ? null : !valid ? "receipt_mismatch" :
      order.due ? "after_expiry" : order.status !== "pending" ? "order_closed" : "reservation_missing";
    await client.query(`
      UPDATE commerce.payments SET status = $2, reference = $3, review_reason = $4,
        paid_at = CASE WHEN $2 = 'paid' THEN now() END WHERE id = $1
    `, [payment.id, sold ? "paid" : "review", receipt.reference, reason]);
    if (sold) {
      await client.query("UPDATE commerce.orders SET status = 'paid' WHERE id = $1", [order.id]);
      await client.query("INSERT INTO commerce.shipments (order_id, method) SELECT id, shipping_method FROM commerce.orders WHERE id = $1",
        [order.id]);
    }
    return order.id;
  });
}
