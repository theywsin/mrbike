import "server-only";
import { createHash } from "node:crypto";
import { getDatabase } from "@/server/db";
import { inTransaction } from "@/server/commerce/reservations.mjs";
import { CommerceError } from "@/server/commerce/cart";
import { audit } from "./access";
import { integer, invalid, missing, text, uuid } from "./fields";

function chosenIds(input) {
  if (!Array.isArray(input.ids) || input.ids.length < 1 || input.ids.length > 25) invalid();
  return [...new Set(input.ids.map(uuid))].sort();
}

function signature(attributes) {
  return JSON.stringify(Object.entries(attributes).sort(([a],[b]) => a.localeCompare(b)));
}

export async function generateVariations(actor, input) {
  const product = uuid(input.product_id);
  const baseSku = text(input.sku_prefix, 65);
  const price = integer(input.price_irr, 9223372036854775807n);
  const lines = text(input.axes, 2000).split(/\r?\n/u).map((line) => line.trim()).filter(Boolean);
  if (!lines.length || lines.length > 5) invalid();
  const keys = new Set();
  let combinations = [{}];
  for (const line of lines) {
    const separator = line.indexOf(":");
    if (separator <= 0) invalid();
    const key = text(line.slice(0, separator), 60);
    if (keys.has(key)) invalid();
    keys.add(key);
    const values = [...new Set(line.slice(separator + 1).split(/[,،]/u).map((value) => value.trim()).filter(Boolean))];
    if (!values.length || values.some((value) => value.length > 100) || values.length * combinations.length > 50) invalid();
    combinations = combinations.flatMap((attributes) => values.map((value) => ({ ...attributes, [key]: value })));
  }

  return inTransaction(getDatabase(), async (client) => {
    const locked = await client.query("SELECT id FROM commerce.products WHERE id=$1 FOR NO KEY UPDATE", [product]);
    if (!locked.rowCount) missing();
    const existing = await client.query("SELECT attributes FROM commerce.variants WHERE product_id=$1", [product]);
    const known = new Set(existing.rows.map(({ attributes }) => signature(attributes)));
    let created = 0;
    for (const attributes of combinations) {
      const match = signature(attributes);
      if (known.has(match)) continue;
      const hash = createHash("sha256").update(match).digest("hex");
      const { rows: [variant] } = await client.query(`
        INSERT INTO commerce.variants (product_id,sku,source_id,attributes,price_irr,active)
        VALUES ($1,$2,$3,$4,$5,false) RETURNING id
      `, [product, baseSku + "-" + hash.slice(0, 10), "variation-" + hash, attributes, price]);
      await client.query("INSERT INTO commerce.inventory (variant_id,on_hand) VALUES ($1,0)", [variant.id]);
      created += 1;
    }
    await audit(client, actor, "product", product, "generate_variations", { created });
    return { created };
  });
}

export async function publishProducts(actor, input) {
  const ids = chosenIds(input);
  if (!["publish", "draft"].includes(input.operation)) invalid();
  const active = input.operation === "publish";
  return inTransaction(getDatabase(), async (client) => {
    const locked = await client.query("SELECT id FROM commerce.products WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE", [ids]);
    if (locked.rowCount !== ids.length) missing();
    const { rows } = await client.query(
      "UPDATE commerce.products SET active=$2 WHERE id=ANY($1::uuid[]) AND active IS DISTINCT FROM $2 RETURNING id", [ids, active],
    );
    for (const { id } of rows) await audit(client, actor, "product", id, "bulk_visibility", { active });
    return {};
  });
}

export async function bulkVariants(actor, input) {
  const ids = chosenIds(input);
  const product = uuid(input.product_id);
  const price = input.price_irr === "" ? null : integer(input.price_irr, 9223372036854775807n);
  const stock = input.on_hand === "" ? null : Number(integer(input.on_hand, 2147483647n));
  if (price === null && stock === null) invalid();
  return inTransaction(getDatabase(), async (client) => {
    const inventory = await client.query("SELECT variant_id,reserved FROM commerce.inventory WHERE variant_id=ANY($1::uuid[]) ORDER BY variant_id FOR UPDATE", [ids]);
    const variants = await client.query("SELECT id,compare_at_irr FROM commerce.variants WHERE id=ANY($1::uuid[]) AND product_id=$2 ORDER BY id FOR UPDATE", [ids, product]);
    if (variants.rowCount !== ids.length) missing();
    if (stock !== null && inventory.rows.some(({ reserved }) => stock < reserved)) throw new CommerceError("RESERVED_STOCK");
    if (price !== null && variants.rows.some(({ compare_at_irr }) => compare_at_irr !== null && BigInt(price) >= BigInt(compare_at_irr))) {
      throw new CommerceError("INVALID_COMPARE_PRICE", 400);
    }
    if (price !== null) await client.query("UPDATE commerce.variants SET price_irr=$2 WHERE id=ANY($1::uuid[])", [ids, price]);
    if (stock !== null) await client.query(`
      INSERT INTO commerce.inventory (variant_id,on_hand) SELECT id,$2 FROM unnest($1::uuid[]) AS v(id)
      ON CONFLICT (variant_id) DO UPDATE SET on_hand=excluded.on_hand
    `, [ids, stock]);
    for (const id of ids) await audit(client, actor, "variant", id, "bulk_inventory_price", { price, stock });
    return {};
  });
}
