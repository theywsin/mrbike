import { isSameOrigin, privateJson, readSmallJson } from "@/server/auth/http";
import { customerFromHeaders, isUuid } from "@/server/customer";
import { getDatabase } from "@/server/db";
import { inTransaction } from "@/server/commerce/reservations.mjs";

export async function POST(request) {
  if (!isSameOrigin(request)) return privateJson({ code: "ORIGIN" }, 403);
  const user = await customerFromHeaders(request.headers);
  if (!user) return privateJson({ code: "UNAUTHORIZED" }, 401);
  const data = await readSmallJson(request, 700);
  if (!isUuid(data?.variantId) || !["subscribe","remove"].includes(data.action)) return privateJson({ code: "INVALID_INPUT" }, 400);
  const id = data.variantId;
  return inTransaction(getDatabase(), async (client) => {
    if (data.action === "remove") {
      await client.query("DELETE FROM commerce.restock_subscriptions WHERE variant_id=$1 AND user_id=$2", [id, user.id]);
      return privateJson({ subscribed: false });
    }
    const { rows: [variant] } = await client.query(`
      SELECT v.preorder,i.on_hand-i.reserved AS stock
      FROM commerce.variants v JOIN commerce.products p ON p.id=v.product_id
      JOIN commerce.inventory i ON i.variant_id=v.id
      WHERE v.id=$1 AND v.active AND p.active FOR UPDATE OF i
    `, [id]);
    if (!variant) return privateJson({ code: "NOT_FOUND" }, 404);
    if (!variant.preorder && variant.stock > 0) return privateJson({ code: "AVAILABLE" }, 409);
    await client.query(`
      INSERT INTO commerce.restock_subscriptions(variant_id,user_id) VALUES ($1,$2)
      ON CONFLICT(variant_id,user_id) DO UPDATE SET id=gen_random_uuid(),queued_at=NULL
      WHERE commerce.restock_subscriptions.queued_at IS NOT NULL
    `, [id, user.id]);
    return privateJson({ subscribed: true });
  });
}
