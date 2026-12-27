import { createHash, randomUUID } from "node:crypto";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { adminMutation, audit } from "@/server/admin/access";
import { CommerceError } from "@/server/commerce/cart";
import { integer, invalid, missing, text, uuid } from "@/server/admin/fields";
import { getDatabase } from "@/server/db";
import { hasMedia, mediaDirectory } from "@/server/admin/media-library";
import { inTransaction } from "@/server/commerce/reservations.mjs";

async function imageBody(request) {
  const limit = 10 * 1024 * 1024;
  if (!request.body) throw new CommerceError("IMAGE_REQUIRED", 400);
  if (Number(request.headers.get("content-length")) > limit) throw new CommerceError("IMAGE_TOO_LARGE", 413);
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      await reader.cancel();
      throw new CommerceError("IMAGE_TOO_LARGE", 413);
    }
    chunks.push(value);
  }
  const bytes = Buffer.concat(chunks);
  const type = bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" ? "png" :
    bytes.subarray(0, 3).toString("hex") === "ffd8ff" ? "jpg" :
    bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" ? "webp" : null;
  if (!type) throw new CommerceError("IMAGE_FORMAT", 400);
  return { bytes, key: `${createHash("sha256").update(bytes).digest("hex")}.${type}` };
}

async function storeImage(image) {
  const directory = mediaDirectory();
  const temp = join(/* turbopackIgnore: true */ directory, `.${randomUUID()}.tmp`);
  await mkdir(/* turbopackIgnore: true */ directory, { recursive: true });
  try {
    await writeFile(/* turbopackIgnore: true */ temp, image.bytes, { flag: "wx" });
    await rename(/* turbopackIgnore: true */ temp, /* turbopackIgnore: true */ join(/* turbopackIgnore: true */ directory, image.key));
  } finally {
    await rm(/* turbopackIgnore: true */ temp, { force: true });
  }
}

export async function POST(request) {
  return adminMutation(request, async (actor) => {
    const query = new URL(request.url).searchParams;
    const targets = { category: "categories", campaign: "home_campaigns", article: "blog_articles", variant: "variants", brand: "brands", store: "store_content", product: "products" };
    const target = Object.keys(targets).filter((key) => query.has(key));
    if (query.get("library") === "1" && query.get("action") === "upload" && target.length === 0) {
      const image = await imageBody(request);
      await storeImage(image);
      return { key: image.key };
    }
    if (target.length !== 1) invalid();
    const [entity] = target;
    const table = targets[entity];
    const id = uuid(query.get(entity));
    const append = entity === "product" && query.get("position") === "append";
    let position = entity === "product" && !append ? integer(query.get("position"), 99n) : null;
    const slots = new Map([["logo", ["image_key", "image_alt"]], ["mobile-logo", ["mobile_key", "mobile_alt"]], ["seal", ["seal_key", "seal_alt"]]]);
    const slot = entity === "store" ? slots.get(query.get("slot")) : null;
    if (entity === "store" && !slot) invalid();
    const alt = text(query.get("alt"), 240, true);
    const action = query.get("action");
    if (!["upload", "remove", "select", "move"].includes(action)) invalid();
    if ((action === "move" && entity !== "product") || (append && !["upload", "select"].includes(action))) invalid();
    const existing = action === "select" ? query.get("key") : null;
    if (action === "select" && !await hasMedia(existing)) missing();
    const image = action === "upload" ? await imageBody(request) : existing ? { key: existing } : null;

    return inTransaction(getDatabase(), async (client) => {
      if (!(await client.query(`SELECT id FROM commerce.${table} WHERE id=$1 FOR UPDATE`, [id])).rowCount) missing();
      if (append) {
        const { rows: [available] } = await client.query(`SELECT n AS position FROM generate_series(0,99) n
          WHERE NOT EXISTS (SELECT 1 FROM commerce.product_media WHERE product_id=$1 AND position=n)
          ORDER BY (n <= coalesce((SELECT max(position) FROM commerce.product_media WHERE product_id=$1),-1)), n LIMIT 1`, [id]);
        if (!available) throw new CommerceError("IMAGE_GALLERY_FULL", 409);
        position = available.position;
      }
      if (action === "move") {
        const destination = integer(query.get("destination"), 99n);
        if (destination === position) return {};
        const { rows } = await client.query("SELECT position,storage_key,alt_text FROM commerce.product_media WHERE product_id=$1 AND position IN ($2,$3)", [id, position, destination]);
        if (!rows.some((row) => row.position === Number(position))) missing();
        await client.query("DELETE FROM commerce.product_media WHERE product_id=$1 AND position IN ($2,$3)", [id, position, destination]);
        for (const row of rows) await client.query("INSERT INTO commerce.product_media (product_id,position,storage_key,alt_text) VALUES ($1,$2,$3,$4)",
          [id, row.position === Number(position) ? destination : position, row.storage_key, row.alt_text]);
        await audit(client, actor, "product", id, "media_move", { position, destination });
        return {};
      }
      if (image?.bytes) await storeImage(image);
      if (slot) {
        const [keyField, altField] = slot;
        await client.query(`UPDATE commerce.store_content SET ${keyField}=$2,${altField}=$3 WHERE id=$1`, [id, image?.key ?? null, image ? alt : ""]);
      } else if (entity === "campaign") {
        await client.query("UPDATE commerce.home_campaigns SET image_key=$2 WHERE id=$1", [id, image?.key ?? null]);
      } else if (entity !== "product") {
        await client.query(`UPDATE commerce.${table} SET image_key=$2, image_alt=$3 WHERE id=$1`, [id, image?.key ?? null, image ? alt : ""]);
      } else if (image) {
        await client.query(`
          INSERT INTO commerce.product_media (product_id, position, storage_key, alt_text) VALUES ($1,$2,$3,$4)
          ON CONFLICT (product_id, position) DO UPDATE SET storage_key=EXCLUDED.storage_key, alt_text=EXCLUDED.alt_text
        `, [id, position, image.key, alt]);
      } else {
        await client.query("DELETE FROM commerce.product_media WHERE product_id=$1 AND position=$2", [id, position]);
      }
      await audit(client, actor, entity === "article" ? "blog_article" : entity, id, image ? "media_upload" : "media_remove", { position, key: image?.key });
      return { key: image?.key ?? null };
    });
  });
}
