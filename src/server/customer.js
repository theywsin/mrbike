import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/server/auth";
import { getDatabase } from "@/server/db";
import { asciiDigits, normalizePhone } from "@/components/phone";

export const isUuid = (id) => typeof id === "string" &&
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);

export async function customerFromHeaders(requestHeaders) {
  if (!requestHeaders.get("cookie")) return null;
  const session = await getAuth().api.getSession({ headers: requestHeaders, query: { disableRefresh: true } });
  if (!session?.user.phoneNumberVerified) return null;
  const { rows } = await getDatabase().query("SELECT role FROM commerce.customer_roles WHERE user_id = $1", [session.user.id]);
  const role = rows[0]?.role ?? "customer";
  if (!["customer", "admin"].includes(role)) return null;
  return { id: session.user.id, phone: session.user.phoneNumber, name: session.user.name, sessionId: session.session.id, role };
}

export const requireCustomer = cache(async function requireCustomer() {
  const user = await customerFromHeaders(await headers());
  if (!user) redirect("/login");
  return user;
});

export async function customerAddresses(userId) {
  const { rows } = await getDatabase().query(`
    SELECT id, recipient, phone, province, city, postal_code, street_address
    FROM commerce.addresses WHERE user_id = $1 ORDER BY recipient, id
  `, [userId]);
  return rows;
}

export function parseAddress(input) {
  const clean = (key, max) => {
    const value = typeof input?.[key] === "string" ? input[key].trim() : "";
    return value && value.length <= max && !value.includes("\0") ? value : null;
  };
  const recipient = clean("recipient", 120);
  const phone = normalizePhone(input?.phone);
  const province = clean("province", 80);
  const city = clean("city", 80);
  const postalCode = asciiDigits(input?.postal_code).trim();
  const street = clean("street_address", 500);
  if (!recipient || !phone || !province || !city || !/^\d{10}$/.test(postalCode) || !street) return null;
  return [recipient, phone, province, city, postalCode, street];
}

export async function customerOrders(userId, page, status = null) {
  const pageSize = 20;
  const { rows } = await getDatabase().query(`
    SELECT id, status, total_irr, created_at FROM commerce.orders
    WHERE user_id = $1 AND ($4::text IS NULL OR status = $4) ORDER BY created_at DESC, id LIMIT $2 OFFSET $3
  `, [userId, pageSize + 1, (page - 1) * pageSize, status]);
  return { orders: rows.slice(0, pageSize), more: rows.length > pageSize };
}

export async function findCustomerTrackingOrder(userId, code) {
  const key = asciiDigits(code).toLowerCase();
  if (!isUuid(key) && !/^[0-9a-f]{8}$/.test(key)) return null;
  const { rows } = await getDatabase().query("SELECT id FROM commerce.orders WHERE user_id=$1 AND left(id::text,length($2))=$2 LIMIT 2", [userId, key]);
  return rows.length === 1 ? rows[0].id : null;
}

export async function customerOrderTimeline(userId, orderId) {
  if (!isUuid(orderId)) return [];
  const { rows } = await getDatabase().query(`
    WITH owned AS (SELECT id, created_at, cancelled_at FROM commerce.orders WHERE id=$1 AND user_id=$2)
    SELECT 'created' AS action, created_at AS happened_at FROM owned
    UNION ALL
    SELECT 'cancel', cancelled_at FROM owned WHERE cancelled_at IS NOT NULL
    UNION ALL
    SELECT 'paid', coalesce(p.paid_at,p.created_at) FROM commerce.payments p JOIN owned ON p.order_id=owned.id WHERE p.status='paid'
    UNION ALL
    SELECT a.action,a.created_at FROM commerce.admin_audit a JOIN owned ON a.entity_id=owned.id
      WHERE a.entity='order' AND a.action IN ('processing','ready','posted','ship','deliver','cancel','return')
        AND (a.action <> 'cancel' OR owned.cancelled_at IS NULL)
    ORDER BY happened_at, action
  `, [orderId, userId]);
  return rows;
}

export async function customerOrder(userId, orderId) {
  if (!isUuid(orderId)) return null;
  const { rows } = await getDatabase().query(`
    SELECT o.id, o.status, o.fulfillment_stage, o.subtotal_irr, o.discount_irr, o.shipping_irr, o.tax_irr, o.fee_irr,
           o.total_irr, o.created_at, o.shipping_address, o.expires_at <= now() AS due,
           EXISTS (SELECT 1 FROM commerce.payments p WHERE p.order_id = o.id AND p.status = 'review') AS payment_review,
           EXISTS (SELECT 1 FROM commerce.payments p WHERE p.order_id = o.id AND p.status = 'failed') AS payment_failed,
           COALESCE((SELECT json_agg(json_build_object(
               'sku', i.sku, 'title', i.title, 'quantity', i.quantity, 'unit_price_irr', i.unit_price_irr::text, 'attributes', i.variant_attributes, 'parcel', i.parcel
             ) ORDER BY i.sku) FROM commerce.order_items i WHERE i.order_id = o.id), '[]'::json) AS items,
           COALESCE((SELECT json_agg(json_build_object(
               'method', s.method, 'status', s.status, 'tracking_code', s.tracking_code
             ) ORDER BY s.shipped_at DESC NULLS LAST, s.id) FROM commerce.shipments s WHERE s.order_id = o.id), '[]'::json) AS shipments
    FROM commerce.orders o WHERE o.user_id = $1 AND o.id = $2
  `, [userId, orderId]);
  return rows[0] ?? null;
}

export async function customerDashboard(userId) {
  const { rows: [summary] } = await getDatabase().query(`
    SELECT
      (SELECT count(*) FROM commerce.orders WHERE user_id = $1) AS orders,
      (SELECT count(*) FROM commerce.orders WHERE user_id = $1 AND status = 'pending') AS pending,
      (SELECT count(*) FROM commerce.orders WHERE user_id = $1 AND status = 'paid') AS paid,
      (SELECT count(*) FROM commerce.addresses WHERE user_id = $1) AS addresses,
      coalesce((SELECT best FROM commerce.riders WHERE user_id = $1), 0) AS best
  `, [userId]);
  const { orders } = await customerOrders(userId, 1);
  return { summary, orders: orders.slice(0, 4) };
}
