import "server-only";

export const shippingOptions = [
  { id: "standard", label: "ارسال آزمایشی استاندارد", price: "900000", businessDays: [2, 5] },
  { id: "pickup", label: "تحویل آزمایشی حضوری", price: "0", businessDays: [1, 1] },
];

export const couponPattern = /^[A-Z0-9_-]{3,32}$/;

export async function bill(client, lines, method, couponCode, lock = false) {
  const subtotal = lines.reduce((sum, line) => sum + BigInt(line.price) * BigInt(line.quantity), 0n);
  const markdown = lines.reduce((sum, line) => sum +
    (BigInt(line.compare_at ?? line.price) - BigInt(line.price)) * BigInt(line.quantity), 0n);
  const coupon = couponCode ? (await client.query(`
    SELECT kind, value, minimum_irr FROM commerce.coupons
    WHERE code = $1 AND active AND starts_at <= now() AND (ends_at IS NULL OR ends_at > now())
    ${lock ? "FOR SHARE" : ""}
  `, [couponCode])).rows[0] : null;
  const eligible = Boolean(coupon && lines.length && subtotal >= BigInt(coupon.minimum_irr));
  const reduction = !eligible ? 0n : coupon.kind === "percent" ?
    subtotal * BigInt(coupon.value) / 100n : BigInt(coupon.value);
  const discount = reduction > subtotal ? subtotal : reduction;
  const shipping = lines.length ? BigInt(method?.price ?? 0) : 0n;
  const rate = process.env.CHECKOUT_TAX_BPS ?? "0";
  if (!/^\d{1,5}$/.test(rate) || Number(rate) > 10000) throw new Error("Invalid CHECKOUT_TAX_BPS");
  const tax = ((subtotal - discount) * BigInt(rate) + 5000n) / 10000n;
  return { subtotal: String(subtotal), markdown: String(markdown), discount: String(discount),
    shipping: String(shipping), tax: String(tax), total: String(subtotal - discount + shipping + tax),
    couponCode, couponValid: !couponCode || eligible };
}
