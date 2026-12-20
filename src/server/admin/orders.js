import "server-only";
import { getDatabase } from "@/server/db";
import { customerOrder, isUuid } from "@/server/customer";
import { CommerceError } from "@/server/commerce/cart";
import { cancelPendingOrder, lockedOrder } from "@/server/commerce/payment";
import { inTransaction } from "@/server/commerce/reservations.mjs";
import { audit } from "./access";
import { invalid, missing, text, uuid } from "./fields";

export const orderStates = ["pending", "paid", "cancelled", "expired", "refunded"];

export async function orderList(q, status, page) {
  const { rows } = await getDatabase().query(`
    SELECT o.id, o.status, o.total_irr, o.created_at, o.shipping_address->>'recipient' AS recipient,
      EXISTS (SELECT 1 FROM commerce.payments p WHERE p.order_id=o.id AND p.status='review') AS review
    FROM commerce.orders o
    WHERE ($2='' OR o.status=$2) AND ($1='' OR strpos(o.id::text, lower($1))>0
      OR strpos(COALESCE(o.shipping_address->>'recipient',''), $1)>0)
    ORDER BY o.created_at DESC, o.id LIMIT 26 OFFSET $3
  `, [q, status, (page - 1) * 25]);
  return { rows: rows.slice(0, 25), more: rows.length > 25 };
}

export async function adminOrder(id) {
  if (!isUuid(id)) return null;
  const db = getDatabase();
  const { rows: [owner] } = await db.query("SELECT user_id, shipping_method FROM commerce.orders WHERE id=$1", [id]);
  if (!owner) return null;
  const [order, payments, shipments, history] = await Promise.all([
    customerOrder(owner.user_id, id),
    db.query("SELECT id, provider, status, amount_irr, reference, review_reason FROM commerce.payments WHERE order_id=$1 ORDER BY created_at DESC, id", [id]),
    db.query("SELECT id, method, status, tracking_code FROM commerce.shipments WHERE order_id=$1 ORDER BY shipped_at NULLS FIRST, id", [id]),
    db.query(`SELECT action, created_at FROM commerce.admin_audit WHERE entity='order' AND entity_id=$1
      ORDER BY created_at DESC LIMIT 25`, [id]),
  ]);
  return { ...order, method: owner.shipping_method, payments: payments.rows, shipments: shipments.rows, history: history.rows };
}

export function changeOrder(actor, input) {
  const orderId = uuid(input.id);
  return inTransaction(getDatabase(), async (client) => {
    const order = await lockedOrder(client, orderId);
    if (!order) missing();
    if (input.action === "cancel") {
      if (order.status === "cancelled") return {};
      await cancelPendingOrder(client, order);
      await audit(client, actor, "order", orderId, "cancel", { from: "pending", to: "cancelled" });
      return {};
    }
    if (order.status !== "paid") throw new CommerceError("ORDER_NOT_PAID");
    if (input.action === "ship") {
      const tracking = text(input.tracking_code, 100);
      const method = text(input.method, 120);
      const id = input.shipment_id ? uuid(input.shipment_id) : null;
      const { rows: [shipment] } = await client.query(`
        SELECT id, status, method, tracking_code FROM commerce.shipments
        WHERE order_id=$1 AND ($2::uuid IS NULL OR id=$2)
        ORDER BY (status='pending') DESC, id LIMIT 1 FOR UPDATE
      `, [orderId, id]);
      if (id && !shipment) missing();
      if (shipment?.status === "shipped" && shipment.method === method && shipment.tracking_code === tracking) return {};
      if (shipment && shipment.status !== "pending") throw new CommerceError("SHIPMENT_STATE");
      if (shipment) {
        await client.query("UPDATE commerce.shipments SET status='shipped', method=$2, tracking_code=$3, shipped_at=now() WHERE id=$1",
          [shipment.id, method, tracking]);
      } else {
        await client.query(`
          INSERT INTO commerce.shipments (order_id, status, method, tracking_code, shipped_at)
          VALUES ($1,'shipped',$2,$3,now())
        `, [orderId, method, tracking]);
      }
      await audit(client, actor, "order", orderId, "ship", { method, tracking });
      return {};
    }
    const next = { deliver: "delivered", return: "returned" }[input.action];
    if (typeof next !== "string") invalid();
    const id = uuid(input.shipment_id);
    const { rows: [shipment] } = await client.query("SELECT status FROM commerce.shipments WHERE order_id=$1 AND id=$2 FOR UPDATE", [orderId, id]);
    if (!shipment) missing();
    if (shipment.status === next) return {};
    if (shipment.status !== "shipped" && !(next === "returned" && shipment.status === "delivered")) {
      throw new CommerceError("SHIPMENT_STATE");
    }
    await client.query("UPDATE commerce.shipments SET status=$2 WHERE id=$1", [id, next]);
    await audit(client, actor, "order", orderId, input.action, { shipment: id, from: shipment.status, to: next });
    return {};
  });
}
