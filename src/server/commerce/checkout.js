import "server-only";
import { createHash } from "node:crypto";
import { getDatabase } from "@/server/db";
import { isUuid } from "@/server/customer";
import { cartLines, CommerceError, lockedCart } from "./cart";
import { lockedOrder, startPayment } from "./payment";
import { expireOrder, expireReservations, inTransaction } from "./reservations.mjs";

import { bill } from "./billing";
import { activeGateway, operationsSettings } from "./operations";
import { enqueueOrderSms } from "./sms-outbox.mjs";
export { shippingOptions } from "./billing";

async function quote(client, userId, addressId, shippingId, lines, couponCode, lock = false) {
  const settings = await operationsSettings(client, lock);
  const provider = activeGateway(settings);
  if (!settings.enabled || !provider) throw new CommerceError("PAYMENT_UNAVAILABLE", 503);
  const method = settings.methods.find(({ id }) => id === shippingId);
  if (!isUuid(addressId) || !method) throw new CommerceError("INVALID_INPUT", 400);
  const { rows: [address] } = await client.query(`
    SELECT id, recipient, phone, province, city, postal_code, street_address
    FROM commerce.addresses WHERE user_id = $1 AND id = $2 FOR SHARE
  `, [userId, addressId]);
  if (!address) throw new CommerceError("ADDRESS_NOT_FOUND", 404);
  if (!lines.length) throw new CommerceError("EMPTY_CART");
  if (lines.some((line) => !line.active || line.stock < line.quantity)) throw new CommerceError("OUT_OF_STOCK");

  const totals = await bill(client, lines, method, couponCode, lock, settings.rate, settings.fee, userId);
  if (!totals.couponValid) throw new CommerceError("COUPON_INVALID");
  const total = BigInt(totals.total);
  if (total > 9223372036854775807n || (provider === "zarinpal" && (total <= 0n || total > BigInt(Number.MAX_SAFE_INTEGER)))) throw new CommerceError("INVALID_TOTAL", 400);
  if (BigInt(totals.total) < BigInt(settings.minimum) || (settings.maximum !== null && BigInt(totals.total) > BigInt(settings.maximum))) {
    throw new CommerceError("ORDER_TOTAL_RANGE", 400);
  }
  const version = createHash("sha256").update(JSON.stringify([
    address, method.id, provider, totals, lines.map(({ id, quantity, price, attributes }) => [id, quantity, price, attributes]),
  ])).digest("hex");
  return { quote: { lines, address, method, version, ...totals }, settings };
}

export async function checkoutQuote(context, input) {
  const db = getDatabase();
  await expireReservations(db);
  return inTransaction(db, async (client) => {
    const cart = await lockedCart(client, context);
    const lines = await cartLines(client, cart.id);
    const result = await quote(client, context.user.id, input.addressId, input.shipping, lines, cart.coupon_code);
    return { ...result.quote, cookie: cart.cookie };
  });
}

export async function createOrder(context, input) {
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
        return { orderId: order.id, paymentUrl: await startPayment(client, order, await operationsSettings(client)), cookie: cart.cookie };
      }
      return { orderId: order.id, cookie: cart.cookie };
    }

    const lines = await cartLines(client, cart.id, true);
    const { rows: [items] } = await client.query("SELECT count(*)::int AS count FROM commerce.cart_items WHERE cart_id = $1", [cart.id]);
    if (items.count !== lines.length) throw new CommerceError("OUT_OF_STOCK");
    const { quote: current, settings } = await quote(client, context.user.id, input.addressId, input.shipping, lines, cart.coupon_code, true);
    if (current.version !== input.version) throw new CommerceError("QUOTE_CHANGED");

    const { rows: [order] } = await client.query(`
      INSERT INTO commerce.orders
        (user_id, request_key, shipping_address, shipping_method, subtotal_irr, shipping_irr, discount_irr, tax_irr, fee_irr, coupon_code, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now() + interval '15 minutes')
      RETURNING id, total_irr
    `, [context.user.id, input.requestKey, current.address, current.method.label, current.subtotal, current.shipping, current.discount, current.tax, current.fee, current.couponCode]);
    if (current.couponCode) await client.query(
      "UPDATE commerce.coupons SET redeemed_order=$2 WHERE code=$1 AND ride_owner=$3",
      [current.couponCode,order.id,context.user.id]);
    await client.query("INSERT INTO commerce.order_reservations (order_id) VALUES ($1)", [order.id]);
    for (const line of lines) {
      await client.query("UPDATE commerce.inventory SET reserved = reserved + $2 WHERE variant_id = $1", [line.id, line.quantity]);
      await client.query(`
        INSERT INTO commerce.order_items (order_id, variant_id, title, sku, quantity, unit_price_irr, variant_attributes, parcel)
        SELECT $1,id,$3,$4,$5,$6,$7,
          jsonb_strip_nulls(jsonb_build_object('weight_g',weight_g,'length_mm',length_mm,'width_mm',width_mm,'height_mm',height_mm))
        FROM commerce.variants WHERE id=$2
      `, [order.id, line.id, line.title, line.sku, line.quantity, line.price, line.attributes]);
    }
    const paymentUrl = await startPayment(client, order, settings);
    await enqueueOrderSms(client, order.id, "order", "created", [order.id.slice(0, 8)]);
    await client.query("UPDATE commerce.carts SET coupon_code = NULL WHERE id = $1", [cart.id]);
    await client.query("DELETE FROM commerce.cart_items WHERE cart_id = $1", [cart.id]);
    return { orderId: order.id, paymentUrl, cookie: cart.cookie };
  });
}
