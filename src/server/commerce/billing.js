import "server-only";

export { shippingOptions } from "./operations";

export const couponPattern = /^[A-Z0-9_-]{3,32}$/;

export async function bill(client, lines, method, couponCode, lock = false, rate = process.env.CHECKOUT_TAX_BPS ?? "0", orderFee = "0", userId = null) {
  const subtotal = lines.reduce((sum, line) => sum + BigInt(line.price) * BigInt(line.quantity), 0n);
  const markdown = lines.reduce((sum, line) => sum +
    (BigInt(line.compare_at ?? line.price) - BigInt(line.price)) * BigInt(line.quantity), 0n);
  const coupon = couponCode ? (await client.query(`
    SELECT kind, value, minimum_irr FROM commerce.coupons
    WHERE code = $1 AND (ride_owner IS NULL OR (ride_owner=$2 AND redeemed_order IS NULL)) AND active AND starts_at <= now() AND (ends_at IS NULL OR ends_at > now())
    ${lock ? "FOR UPDATE" : ""}
  `, [couponCode,userId])).rows[0] : null;
  const eligible = Boolean(coupon && lines.length && subtotal >= BigInt(coupon.minimum_irr));
  const reduction = !eligible ? 0n : coupon.kind === "percent" ?
    subtotal * BigInt(coupon.value) / 100n : BigInt(coupon.value);
  const discount = reduction > subtotal ? subtotal : reduction;
  const shipping = lines.length ? BigInt(method?.price ?? 0) : 0n;
  if (!/^\d{1,5}$/.test(rate) || Number(rate) > 10000) throw new Error("Invalid CHECKOUT_TAX_BPS");
  const tax = ((subtotal - discount) * BigInt(rate) + 5000n) / 10000n;
  const fee = lines.length ? BigInt(orderFee) : 0n;
  return { subtotal: String(subtotal), markdown: String(markdown), discount: String(discount),
    shipping: String(shipping), tax: String(tax), fee: String(fee), total: String(subtotal - discount + shipping + tax + fee),
    couponCode, couponValid: !couponCode || eligible };
}
