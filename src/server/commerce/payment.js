import "server-only";
import { randomUUID } from "node:crypto";
import { authOrigin } from "@/server/auth";
import { isUuid } from "@/server/customer";
import { CommerceError } from "./cart";
import { expireOrder, inTransaction, settleReservation } from "./reservations.mjs";
import { getDatabase } from "@/server/db";
import { enqueueOrderSms } from "./sms-outbox.mjs";
import { activeGateway, operationsSettings } from "./operations";
import { requestZarinpal, verifyZarinpal, zarinpalAuthority, zarinpalUrl } from "./zarinpal.mjs";

async function sandboxEnabled() {
  return activeGateway(await operationsSettings()) === "sandbox";
}

export async function lockedOrder(client, id, userId) {
  if (!isUuid(id)) return null;
  const { rows } = await client.query(`
    SELECT id, status, total_irr, expires_at <= now() AS due
    FROM commerce.orders WHERE id = $1 AND ($2::text IS NULL OR user_id = $2) FOR UPDATE
  `, [id, userId ?? null]);
  return rows[0] ?? null;
}

export async function startPayment(client, order, settings) {
  const provider = activeGateway(settings);
  if (!provider) throw new CommerceError("PAYMENT_UNAVAILABLE", 503);
  const { rows: [existing] } = await client.query(`
    SELECT authority, status, provider FROM commerce.payments
    WHERE order_id = $1 AND status IN ('pending', 'review')
    ORDER BY (status = 'review') DESC LIMIT 1
  `, [order.id]);
  if (existing?.status === "review") throw new CommerceError("PAYMENT_REVIEW");
  if (existing?.provider === "zarinpal") return zarinpalUrl(existing.authority);
  if (existing && provider === "sandbox") return `/payment/sandbox/${existing.authority}`;
  if (existing) throw new CommerceError("PAYMENT_UNAVAILABLE", 503);

  if (provider === "zarinpal") {
    let authority;
    try {
      authority = await requestZarinpal(settings.merchantCipher, order, new URL(settings.callback, authOrigin()).href);
    } catch { throw new CommerceError("PAYMENT_UNAVAILABLE", 503); }
    await client.query(`INSERT INTO commerce.payments (order_id,provider,authority,amount_irr,merchant_cipher)
      VALUES ($1,'zarinpal',$2,$3,$4)`, [order.id, authority, order.total_irr, settings.merchantCipher]);
    return zarinpalUrl(authority);
  }
  const authority = randomUUID();
  const { rows: [payment] } = await client.query(`
    INSERT INTO commerce.payments (order_id, provider, authority, amount_irr)
    VALUES ($1, 'sandbox', $2, $3) RETURNING id
  `, [order.id, authority, order.total_irr]);
  await client.query(`
    INSERT INTO commerce.sandbox_payments (authority, payment_id, amount_irr)
    VALUES ($1, $2, $3)
  `, [authority, payment.id, order.total_irr]);
  return `/payment/sandbox/${authority}`;
}

export async function cancelPendingOrder(client, order) {
  if (order.status !== "pending" || order.due) throw new CommerceError("ORDER_NOT_PENDING");
  // A paid attempt still awaiting a callback will be routed to review after cancellation.
  const { rowCount } = await client.query(
    "SELECT id FROM commerce.payments WHERE order_id = $1 AND status = 'review'", [order.id],
  );
  if (rowCount) throw new CommerceError("PAYMENT_REVIEW");
  await settleReservation(client, order.id, false);
  await client.query("UPDATE commerce.orders SET status = 'cancelled', cancelled_at = now() WHERE id = $1", [order.id]);
  await enqueueOrderSms(client, order.id, "stage", "cancelled", [order.id.slice(0, 8), "لغوشده"]);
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
    return { orderId, paymentUrl: await startPayment(client, order, await operationsSettings(client)) };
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
  if (!isUuid(authority) || !await sandboxEnabled()) return null;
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

export async function reconcilePayment(authority, provider = "sandbox") {
  if (provider === "sandbox" ? !isUuid(authority) || !await sandboxEnabled() : !zarinpalAuthority(authority)) return null;
  const db = getDatabase();
  const { rows: [lookup] } = await db.query(
    "SELECT order_id FROM commerce.payments WHERE provider = $2 AND authority = $1", [authority, provider],
  );
  if (!lookup) return null;
  return inTransaction(db, async (client) => {
    const order = await lockedOrder(client, lookup.order_id);
    const { rows: [payment] } = await client.query(`
      SELECT id, status, amount_irr, merchant_cipher FROM commerce.payments
      WHERE provider = $2 AND authority = $1 FOR UPDATE
    `, [authority, provider]);
    await expireOrder(client, order);
    if (["paid", "review"].includes(payment.status)) return order.id;
    const receipt = provider === "sandbox" ? await sandboxReceipt(client, authority) :
      await verifyZarinpal(payment.merchant_cipher, authority, payment.amount_irr);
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
      await enqueueOrderSms(client, order.id, "payment", "paid", [order.id.slice(0, 8)]);
      await client.query("INSERT INTO commerce.shipments (order_id, method) SELECT id, shipping_method FROM commerce.orders WHERE id = $1",
        [order.id]);
    }
    return order.id;
  });
}
