import "server-only";
import { cookies, headers } from "next/headers";
import { getDatabase } from "@/server/db";
import { authOrigin } from "@/server/auth";
import { customerFromHeaders, isUuid } from "@/server/customer";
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

export async function lockedCart(client, { user, guest }, create = false) {
  if (!user) {
    if (guest) {
      const { rows: [cart] } = await client.query(
        "SELECT id FROM commerce.carts WHERE id = $1 AND user_id IS NULL FOR UPDATE", [guest],
      );
      if (cart) return { ...cart };
    }
    if (!create) return null;
    const { rows: [cart] } = await client.query("INSERT INTO commerce.carts DEFAULT VALUES RETURNING id");
    return { ...cart, cookie: cart.id };
  }

  await client.query("INSERT INTO commerce.carts (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING", [user.id]);
  const { rows: [cart] } = await client.query(
    "SELECT id FROM commerce.carts WHERE user_id = $1 FOR UPDATE", [user.id],
  );
  if (guest) {
    const { rowCount } = await client.query(
      "SELECT id FROM commerce.carts WHERE id = $1 AND user_id IS NULL FOR UPDATE", [guest],
    );
    if (rowCount) {
      await client.query(`
        INSERT INTO commerce.cart_items AS current (cart_id, variant_id, quantity)
        SELECT $1, ci.variant_id, least(ci.quantity, i.on_hand - i.reserved, 99)
        FROM commerce.cart_items ci
        JOIN commerce.inventory i ON i.variant_id = ci.variant_id
        JOIN commerce.variants v ON v.id = ci.variant_id AND v.active
        JOIN commerce.products p ON p.id = v.product_id AND p.active
        WHERE ci.cart_id = $2 AND i.on_hand > i.reserved
        ON CONFLICT (cart_id, variant_id) DO UPDATE SET quantity = greatest(current.quantity,
          least(current.quantity + excluded.quantity, 99,
            (SELECT on_hand - reserved FROM commerce.inventory WHERE variant_id = current.variant_id)))
      `, [cart.id, guest]);
      await client.query("DELETE FROM commerce.carts WHERE id = $1 AND user_id IS NULL", [guest]);
    }
    cart.cookie = null;
  }
  return cart;
}

export async function cartLines(client, id, lock = false) {
  if (!id) return [];
  const { rows } = await client.query(`
    SELECT ci.variant_id AS id, ci.quantity, p.title, p.slug, v.sku, v.attributes,
           v.price_irr::text AS price, v.compare_at_irr::text AS compare_at,
           (SELECT storage_key FROM commerce.product_media WHERE product_id = p.id ORDER BY position LIMIT 1) AS image,
           p.active AND v.active AS active, COALESCE(i.on_hand - i.reserved, 0) AS stock
    FROM commerce.cart_items ci JOIN commerce.variants v ON v.id = ci.variant_id
    JOIN commerce.products p ON p.id = v.product_id
    ${lock ? "JOIN" : "LEFT JOIN"} commerce.inventory i ON i.variant_id = v.id
    WHERE ci.cart_id = $1 ORDER BY ci.variant_id
    ${lock ? "FOR UPDATE OF i FOR SHARE OF v, p" : ""}
  `, [id]);
  return rows;
}

export function subtotal(lines) {
  return lines.reduce((sum, line) => sum + BigInt(line.price) * BigInt(line.quantity), 0n);
}

export async function getCart(context) {
  if (!context.user && !context.guest) return { lines: [], subtotal: "0" };
  return inTransaction(getDatabase(), async (client) => {
    const cart = await lockedCart(client, context);
    const lines = await cartLines(client, cart?.id);
    return { lines, subtotal: subtotal(lines).toString(), cookie: cart?.cookie };
  });
}

export async function updateCart(context, { variantId, quantity, add }) {
  if (!isUuid(variantId) || !Number.isInteger(quantity) || quantity < (add ? 1 : 0) || quantity > 99) {
    throw new CommerceError("INVALID_INPUT", 400);
  }
  return inTransaction(getDatabase(), async (client) => {
    const cart = await lockedCart(client, context, quantity > 0);
    if (!cart) return { lines: [], subtotal: "0" };
    if (quantity === 0) {
      await client.query("DELETE FROM commerce.cart_items WHERE cart_id = $1 AND variant_id = $2", [cart.id, variantId]);
    } else {
      const { rows: [variant] } = await client.query(`
        SELECT i.on_hand - i.reserved AS stock, COALESCE(ci.quantity, 0) AS current
        FROM commerce.variants v JOIN commerce.products p ON p.id = v.product_id
        JOIN commerce.inventory i ON i.variant_id = v.id
        LEFT JOIN commerce.cart_items ci ON ci.cart_id = $1 AND ci.variant_id = v.id
        WHERE v.id = $2 AND p.active AND v.active
      `, [cart.id, variantId]);
      if (!variant) throw new CommerceError("OUT_OF_STOCK");
      const next = quantity + (add ? variant.current : 0);
      if ((next > variant.stock && next >= variant.current) || next > 99) throw new CommerceError("OUT_OF_STOCK");
      await client.query(`
        INSERT INTO commerce.cart_items (cart_id, variant_id, quantity) VALUES ($1, $2, $3)
        ON CONFLICT (cart_id, variant_id) DO UPDATE SET quantity = excluded.quantity
      `, [cart.id, variantId, next]);
    }
    const lines = await cartLines(client, cart.id);
    return { lines, subtotal: subtotal(lines).toString(), cookie: cart.cookie };
  });
}
