import "server-only";
import { getDatabase } from "@/server/db";
import { inTransaction } from "@/server/commerce/reservations.mjs";
import { audit } from "./access";
import { integer, missing, uuid } from "./fields";

export async function saveFeaturedProduct(actor, input) {
  const id = uuid(input.id);
  const position = input.position === "" ? null : Number(integer(input.position, 999n));
  return inTransaction(getDatabase(), async (client) => {
    const { rowCount } = await client.query("UPDATE commerce.products SET home_position=$2 WHERE id=$1", [id, position]);
    if (!rowCount) missing();
    await audit(client, actor, "product", id, "home_position", { position });
  });
}
