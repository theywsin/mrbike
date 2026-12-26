import "server-only";
import { getDatabase } from "@/server/db";
import { isUuid } from "@/server/customer";
import { audit } from "@/server/admin/access";
import { CommerceError } from "@/server/commerce/cart";
import { inTransaction } from "@/server/commerce/reservations.mjs";

export async function customerReturns(userId, orderId) {
  const { rows } = await getDatabase().query(`
    SELECT r.id, r.kind, r.reason, r.status, r.response, r.created_at
    FROM commerce.return_requests r JOIN commerce.orders o ON o.id=r.order_id
    WHERE o.user_id=$1 AND o.id=$2 ORDER BY r.created_at DESC, r.id
  `, [userId, orderId]);
  return rows;
}

function readText(value, min) {
  const cleaned = typeof value === "string" ? value.trim() : "";
  if (cleaned.length < min || cleaned.length > 1000 || cleaned.includes("\0")) {
    throw new CommerceError("INVALID_INPUT", 400);
  }
  return cleaned;
}

export async function changeCustomerReturn(userId, input) {
  if (input?.action === "cancel" && isUuid(input.id)) {
    const { rowCount } = await getDatabase().query(`
      UPDATE commerce.return_requests r SET status='cancelled', updated_at=now()
      FROM commerce.orders o WHERE r.order_id=o.id AND o.user_id=$1 AND r.id=$2 AND r.status='pending'
    `, [userId, input.id]);
    if (!rowCount) throw new CommerceError("NOT_FOUND", 404);
    return;
  }
  if (input?.action !== "create" || !isUuid(input.orderId) || !["return", "exchange"].includes(input.kind)) {
    throw new CommerceError("INVALID_INPUT", 400);
  }
  const reason = readText(input.reason, 10);
  return inTransaction(getDatabase(), async (client) => {
    const { rows: [order] } = await client.query("SELECT status FROM commerce.orders WHERE id=$1 AND user_id=$2 FOR UPDATE", [input.orderId, userId]);
    if (!order) throw new CommerceError("NOT_FOUND", 404);
    const { rowCount: delivered } = await client.query("SELECT 1 FROM commerce.shipments WHERE order_id=$1 AND status='delivered' LIMIT 1", [input.orderId]);
    if (order.status !== "paid" || !delivered) throw new CommerceError("RETURN_NOT_ELIGIBLE", 409);
    const { rowCount } = await client.query(`
      INSERT INTO commerce.return_requests (order_id,kind,reason) VALUES ($1,$2,$3)
      ON CONFLICT DO NOTHING
    `, [input.orderId, input.kind, reason]);
    if (!rowCount) throw new CommerceError("RETURN_ALREADY_EXISTS", 409);
  });
}

export async function reviewReturn(actor, input) {
  const expected = { approved: "pending", rejected: "pending", completed: "approved" };
  const status = input.status;
  if (!isUuid(input.id) || !Object.hasOwn(expected, status)) throw new CommerceError("INVALID_INPUT", 400);
  const response = readText(input.response, 5);
  return inTransaction(getDatabase(), async (client) => {
    const { rows: [updated] } = await client.query(`
      UPDATE commerce.return_requests SET status=$2, response=$3, updated_at=now()
      WHERE id=$1 AND status=$4 RETURNING order_id
    `, [input.id, status, response, expected[status]]);
    if (!updated) throw new CommerceError("RETURN_STATE", 409);
    await audit(client, actor, "order", updated.order_id, "return_" + status, {
      requestId: input.id, before: expected[status], after: status,
    });
  });
}
