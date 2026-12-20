import "server-only";
import { createHash } from "node:crypto";
import { getDatabase } from "@/server/db";
import { isUuid } from "@/server/customer";
import { cartLines, CommerceError, lockedCart, subtotal } from "./cart";
import { lockedOrder, sandboxEnabled, startSandbox } from "./payment";
import { expireOrder, expireReservations, inTransaction } from "./reservations.mjs";

export const shippingOptions = [
  { id: "standard", label: "ارسال آزمایشی استاندارد", price: "900000" },
  { id: "pickup", label: "تحویل آزمایشی حضوری", price: "0" },
];

async function quote(client, userId, addressId, shippingId, lines) {
  const method = shippingOptions.find(({ id }) => id === shippingId);
  if (!isUuid(addressId) || !method) throw new CommerceError("INVALID_INPUT", 400);
  const { rows: [address] } = await client.query(`
    SELECT id, recipient, phone, province, city, postal_code, street_address
    FROM commerce.addresses WHERE user_id = $1 AND id = $2 FOR SHARE
  `, [userId, addressId]);
  if (!address) throw new CommerceError("ADDRESS_NOT_FOUND", 404);
  if (!lines.length) throw new CommerceError("EMPTY_CART");
  if (lines.some((line) => !line.active || line.stock < line.quantity)) throw new CommerceError("OUT_OF_STOCK");

  const sum = subtotal(lines);
  const total = sum + BigInt(method.price);
  if (total > 9223372036854775807n) throw new CommerceError("INVALID_TOTAL", 400);
  // Prices in the catalog already include active markdowns. No coupon policy is configured.
  const key = createHash("sha256").update(JSON.stringify([
    address, method.id, method.price, lines.map(({ id, quantity, price }) => [id, quantity, price]),
  ])).digest("hex");
  return { lines, address, method, version: key, subtotal: sum.toString(), shipping: method.price, total: total.toString() };
}

function requireSandbox() {
  if (!sandboxEnabled()) throw new CommerceError("PAYMENT_UNAVAILABLE", 503);
}

export async function checkoutQuote(context, input) {
  requireSandbox();
  const db = getDatabase();
  await expireReservations(db);
  return inTransaction(db, async (client) => {
    const cart = await lockedCart(client, context);
    const lines = await cartLines(client, cart.id);
    return { ...(await quote(client, context.user.id, input.addressId, input.shipping, lines)), cookie: cart.cookie };
  });
}

export async function createOrder(context, input) {
  requireSandbox();
  if (!isUuid(input.requestKey) || typeof input.version !== "string" || !/^[a-f0-9]{64}$/.test(input.version)) {
    throw new CommerceError("INVALID_INPUT", 400);
  }
  const db = getDatabase();
  await expireReservations(db);
  return inTransaction(db, async (client) => {
    const cart = await lockedCart(client, context);
    const { rows: [prior] } = await client.query(
      "SELECT id FROM commerce.orders WHERE user_id = $1 AND request_key = $2",
      [context.user.id, input.requestKey],
    );
    if (prior) {
      const order = await lockedOrder(client, prior.id, context.user.id);
      await expireOrder(client, order);
      if (order.status === "pending" && !order.due) {
        return { orderId: order.id, paymentUrl: `/payment/sandbox/${await startSandbox(client, order)}`, cookie: cart.cookie };
      }
      return { orderId: order.id, cookie: cart.cookie };
    }

    const lines = await cartLines(client, cart.id, true);
    const { rows: [items] } = await client.query("SELECT count(*)::int AS count FROM commerce.cart_items WHERE cart_id = $1", [cart.id]);
    if (items.count !== lines.length) throw new CommerceError("OUT_OF_STOCK");
    const current = await quote(client, context.user.id, input.addressId, input.shipping, lines);
    if (current.version !== input.version) throw new CommerceError("QUOTE_CHANGED");

    const { rows: [order] } = await client.query(`
      INSERT INTO commerce.orders
        (user_id, request_key, shipping_address, shipping_method, subtotal_irr, shipping_irr, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6, now() + interval '15 minutes')
      RETURNING id, total_irr
    `, [context.user.id, input.requestKey, current.address, current.method.label, current.subtotal, current.shipping]);
    await client.query("INSERT INTO commerce.order_reservations (order_id) VALUES ($1)", [order.id]);
    for (const line of lines) {
      await client.query("UPDATE commerce.inventory SET reserved = reserved + $2 WHERE variant_id = $1", [line.id, line.quantity]);
      await client.query(`
        INSERT INTO commerce.order_items (order_id, variant_id, title, sku, quantity, unit_price_irr)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [order.id, line.id, line.title, line.sku, line.quantity, line.price]);
    }
    const authority = await startSandbox(client, order);
    await client.query("DELETE FROM commerce.cart_items WHERE cart_id = $1", [cart.id]);
    return { orderId: order.id, paymentUrl: `/payment/sandbox/${authority}`, cookie: cart.cookie };
  });
}
