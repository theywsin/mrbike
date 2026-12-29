import "server-only";
import { cookies, headers } from "next/headers";
import { getDatabase } from "@/server/db";
import { authOrigin } from "@/server/auth";
import { customerFromHeaders, isUuid } from "@/server/customer";
import { bill, couponPattern } from "./billing";
import { activeGateway, operationsSettings } from "./operations";
import { inTransaction } from "./reservations.mjs";

export const cartCookie = "mrbike_cart";

export class CommerceError extends Error {
  constructor(code, status = 409) {
    super(code);
    this.status = status;
  }
}

export async function cartContext() {
  const [jar, requestHeaders] = await Promise.all([cookies(), headers()]);
  const user = await customerFromHeaders(requestHeaders);
  const guest = jar.get(cartCookie)?.value;
  return { user, guest: isUuid(guest) ? guest : null };
}

export const setGuestCart = (response, id) => {
  response.cookies.set(cartCookie, id ?? "", {
    httpOnly: true, secure: authOrigin().startsWith("https:"), sameSite: "lax",
    path: "/", maxAge: id ? 60 * 60 * 24 * 30 : 0,
  });
};

// Read both carts without merging them on a prefetched checkout page.
export async function hasCartItems({user, guest}) {
  const { rowCount } = await getDatabase().query(`
    SELECT 1 FROM commerce.carts c JOIN commerce.cart_items ci ON ci.cart_id=c.id
    WHERE c.user_id=$1 OR (c.user_id IS NULL AND c.id=$2) LIMIT 1
  `, [user.id, guest]);
  return rowCount > 0;
}

export async function lockedCart(client, { user, guest }, create = false) {
  if (!user) {
    if (guest) {
      const { rows: [cart] } = await client.query(
        "SELECT id, coupon_code FROM commerce.carts WHERE id = $1 AND user_id IS NULL FOR UPDATE", [guest],
      );
      if (cart) return { ...cart };
    }
    if (!create) return null;
    const { rows: [cart] } = await client.query("INSERT INTO commerce.carts DEFAULT VALUES RETURNING id, coupon_code");
    return { ...cart, cookie: cart.id };
  }

  await client.query("INSERT INTO commerce.carts (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING", [user.id]);
  const { rows: [cart] } = await client.query(
    "SELECT id, coupon_code FROM commerce.carts WHERE user_id = $1 FOR UPDATE", [user.id],
  );
  if (guest) {
    const { rowCount } = await client.query(
      "SELECT id, coupon_code FROM commerce.carts WHERE id = $1 AND user_id IS NULL FOR UPDATE", [guest],
    );
    if (rowCount) {
      await client.query(`
        INSERT INTO commerce.cart_items AS current (cart_id, variant_id, quantity)
        SELECT $1, ci.variant_id, least(ci.quantity, i.on_hand - i.reserved, 99)
        FROM commerce.cart_items ci
        JOIN commerce.inventory i ON i.variant_id = ci.variant_id
        JOIN commerce.variants v ON v.id = ci.variant_id AND v.active AND NOT v.preorder
        JOIN commerce.products p ON p.id = v.product_id AND p.active
        WHERE ci.cart_id = $2 AND i.on_hand > i.reserved
        ON CONFLICT (cart_id, variant_id) DO UPDATE SET quantity = greatest(current.quantity,
          least(current.quantity + excluded.quantity, 99,
            (SELECT on_hand - reserved FROM commerce.inventory WHERE variant_id = current.variant_id)))
      `, [cart.id, guest]);
      const { rows: [merged] } = await client.query(`
        UPDATE commerce.carts SET coupon_code = coalesce(coupon_code, (SELECT coupon_code FROM commerce.carts WHERE id = $2))
        WHERE id = $1 RETURNING coupon_code
      `, [cart.id, guest]);
      cart.coupon_code = merged.coupon_code;
      await client.query("DELETE FROM commerce.carts WHERE id = $1 AND user_id IS NULL", [guest]);
    }
    cart.cookie = null;
  }
  return { ...cart, owner: user.id };
}

export async function cartLines(client, id, lock = false) {
  if (!id) return [];
  const { rows } = await client.query(`
    SELECT ci.variant_id AS id, ci.quantity, p.id AS product_id, c.slug AS category, p.title, p.slug, v.sku, v.attributes,
           v.price_irr::text AS price, v.compare_at_irr::text AS compare_at,
           COALESCE(v.image_key, (SELECT storage_key FROM commerce.product_media WHERE product_id = p.id ORDER BY position LIMIT 1)) AS image,
           p.active AND v.active AND NOT v.preorder AS active, COALESCE(i.on_hand - i.reserved, 0) AS stock
    FROM commerce.cart_items ci JOIN commerce.variants v ON v.id = ci.variant_id
    JOIN commerce.products p ON p.id = v.product_id
    JOIN commerce.categories c ON c.id = p.category_id
    ${lock ? "JOIN" : "LEFT JOIN"} commerce.inventory i ON i.variant_id = v.id
    WHERE ci.cart_id = $1 ORDER BY ci.variant_id
    ${lock ? "FOR UPDATE OF i FOR SHARE OF v, p" : ""}
  `, [id]);
  return rows;
}

async function cartSnapshot(client, cart, shipping, settings) {
  settings ??= await operationsSettings(client);
  const { methods: shippingOptions, rate, fee } = settings;
  const lines = await cartLines(client, cart?.id);
  const method = shippingOptions.find(({ id }) => id === shipping) ?? shippingOptions[0];
  const variants = lines.length ? (await client.query(`
    SELECT replacement.product_id, replacement.id, replacement.sku, replacement.attributes,
           least(i.on_hand - i.reserved, 99) - coalesce(existing.quantity, 0) AS stock
    FROM commerce.variants original JOIN commerce.cart_items ci ON ci.variant_id = original.id
    JOIN commerce.variants replacement ON replacement.product_id = original.product_id AND replacement.active AND NOT replacement.preorder
    JOIN commerce.inventory i ON i.variant_id = replacement.id
    LEFT JOIN commerce.cart_items existing ON existing.variant_id = replacement.id AND existing.cart_id = ci.cart_id
    WHERE ci.cart_id = $1 ORDER BY replacement.sku
  `, [cart.id])).rows : [];
  return {
    lines: lines.map((line) => ({ ...line, alternatives: [...new Map(variants
      .filter((variant) => variant.product_id === line.product_id && variant.id !== line.id)
      .map((variant) => [variant.id, variant])).values()] })),
    ...await bill(client, lines, method, cart?.coupon_code ?? null, false, rate, fee, cart?.owner),
    method: method?.id ?? "", shippingOptions, checkoutAvailable: settings.enabled && Boolean(method && activeGateway(settings)), cookie: cart?.cookie,
  };
}

export async function getCart(context) {
  return inTransaction(getDatabase(), async (client) => cartSnapshot(client, await lockedCart(client, context)));
}

export async function changeCartOptions(context, input) {
  const code = typeof input.coupon === "string" ? input.coupon.trim().toUpperCase() : null;
  if (input.action === "coupon" && (code === null || (code && !couponPattern.test(code)))) {
    throw new CommerceError("INVALID_INPUT", 400);
  }
  return inTransaction(getDatabase(), async (client) => {
    const cart = await lockedCart(client, context);
    const settings = await operationsSettings(client);
    const shipping = settings.methods.find(({ id }) => id === input.shipping);
    if (!shipping && (input.action !== "coupon" || settings.methods.length > 0)) throw new CommerceError("INVALID_INPUT", 400);
    if (input.action === "coupon") {
      if (!cart) throw new CommerceError("EMPTY_CART");
      const totals = await bill(client, await cartLines(client, cart.id), shipping, code || null, true, settings.rate, settings.fee, context.user?.id);
      if (!totals.couponValid) throw new CommerceError("COUPON_INVALID");
      await client.query("UPDATE commerce.carts SET coupon_code = $2 WHERE id = $1", [cart.id, code || null]);
      cart.coupon_code = code || null;
    }
    return cartSnapshot(client, cart, shipping?.id, settings);
  });
}

export async function swapCartVariant(context, { variantId, replacementId, shipping }) {
  if (!isUuid(variantId) || !isUuid(replacementId) || variantId === replacementId) {
    throw new CommerceError("INVALID_INPUT", 400);
  }
  return inTransaction(getDatabase(), async (client) => {
    const cart = await lockedCart(client, context);
    if (!cart) throw new CommerceError("EMPTY_CART");
    const { rows: [source] } = await client.query(`
      SELECT ci.quantity, v.product_id FROM commerce.cart_items ci
      JOIN commerce.variants v ON v.id = ci.variant_id
      WHERE ci.cart_id = $1 AND ci.variant_id = $2
    `, [cart.id, variantId]);
    if (!source) throw new CommerceError("CART_CHANGED");
    const { rows: [target] } = await client.query(`
      SELECT i.on_hand - i.reserved AS stock, coalesce(ci.quantity, 0) AS quantity
      FROM commerce.variants v JOIN commerce.inventory i ON i.variant_id = v.id
      JOIN commerce.products p ON p.id = v.product_id
      LEFT JOIN commerce.cart_items ci ON ci.cart_id = $1 AND ci.variant_id = v.id
      WHERE v.id = $2 AND v.product_id = $3 AND v.active AND NOT v.preorder AND p.active
      FOR UPDATE OF i FOR SHARE OF v, p
    `, [cart.id, replacementId, source.product_id]);
    if (!target) throw new CommerceError("INVALID_INPUT", 400);
    const quantity = source.quantity + target.quantity;
    if (quantity > Math.min(99, target.stock)) throw new CommerceError("OUT_OF_STOCK");
    await client.query(`
      INSERT INTO commerce.cart_items (cart_id, variant_id, quantity) VALUES ($1, $2, $3)
      ON CONFLICT (cart_id, variant_id) DO UPDATE SET quantity = excluded.quantity
    `, [cart.id, replacementId, quantity]);
    await client.query("DELETE FROM commerce.cart_items WHERE cart_id = $1 AND variant_id = $2", [cart.id, variantId]);
    return cartSnapshot(client, cart, shipping);
  });
}

export async function updateCart(context, { variantId, quantity, add, shipping }) {
  if (!isUuid(variantId) || !Number.isInteger(quantity) || quantity < (add ? 1 : 0) || quantity > 99) {
    throw new CommerceError("INVALID_INPUT", 400);
  }
  return inTransaction(getDatabase(), async (client) => {
    const cart = await lockedCart(client, context, quantity > 0);
    if (!cart) return cartSnapshot(client, null, shipping);
    if (quantity === 0) {
      await client.query("DELETE FROM commerce.cart_items WHERE cart_id = $1 AND variant_id = $2", [cart.id, variantId]);
    } else {
      const { rows: [variant] } = await client.query(`
        SELECT i.on_hand - i.reserved AS stock, COALESCE(ci.quantity, 0) AS current
        FROM commerce.variants v JOIN commerce.products p ON p.id = v.product_id
        JOIN commerce.inventory i ON i.variant_id = v.id
        LEFT JOIN commerce.cart_items ci ON ci.cart_id = $1 AND ci.variant_id = v.id
        WHERE v.id = $2 AND p.active AND v.active AND NOT v.preorder
      `, [cart.id, variantId]);
      if (!variant) throw new CommerceError("OUT_OF_STOCK");
      const next = quantity + (add ? variant.current : 0);
      if ((next > variant.stock && next >= variant.current) || next > 99) throw new CommerceError("OUT_OF_STOCK");
      await client.query(`
        INSERT INTO commerce.cart_items (cart_id, variant_id, quantity) VALUES ($1, $2, $3)
        ON CONFLICT (cart_id, variant_id) DO UPDATE SET quantity = excluded.quantity
      `, [cart.id, variantId, next]);
    }
    return cartSnapshot(client, cart, shipping);
  });
}
