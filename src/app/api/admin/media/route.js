import { createHash, randomUUID } from "node:crypto";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { adminMutation, audit } from "@/server/admin/access";
import { integer, invalid, missing, text, uuid } from "@/server/admin/fields";
import { getDatabase } from "@/server/db";
import { inTransaction } from "@/server/commerce/reservations.mjs";

async function imageBody(request) {
  const limit = 5 * 1024 * 1024;
  if (!request.body || Number(request.headers.get("content-length")) > limit) invalid();
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      await reader.cancel();
      invalid();
    }
    chunks.push(value);
  }
  const bytes = Buffer.concat(chunks);
  const type = bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" ? "png" :
    bytes.subarray(0, 3).toString("hex") === "ffd8ff" ? "jpg" :
    bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" ? "webp" : null;
  if (!type) invalid();
  return { bytes, key: `${createHash("sha256").update(bytes).digest("hex")}.${type}` };
}

export async function POST(request) {
  return adminMutation(request, async (actor) => {
    const query = new URL(request.url).searchParams;
    const category = query.has("category");
    const campaign = query.has("campaign");
    const id = uuid(query.get(campaign ? "campaign" : category ? "category" : "product"));
    const position = category || campaign ? null : integer(query.get("position"), 99n);
    const table = campaign ? "home_campaigns" : category ? "categories" : "products";
    const alt = text(query.get("alt"), 240, true);
    const action = query.get("action");
    if (!["upload", "remove"].includes(action)) invalid();
    const image = action === "upload" ? await imageBody(request) : null;

    return inTransaction(getDatabase(), async (client) => {
      if (!(await client.query(`SELECT id FROM commerce.${table} WHERE id=$1 FOR UPDATE`, [id])).rowCount) missing();
      if (image) {
        const directory = resolve(/* turbopackIgnore: true */ process.env.CATALOG_MEDIA_DIR ?? ".data/catalog-media");
        const temp = join(/* turbopackIgnore: true */ directory, `.${randomUUID()}.tmp`);
        await mkdir(/* turbopackIgnore: true */ directory, { recursive: true });
        try {
          await writeFile(/* turbopackIgnore: true */ temp, image.bytes, { flag: "wx" });
          await rename(/* turbopackIgnore: true */ temp, /* turbopackIgnore: true */ join(/* turbopackIgnore: true */ directory, image.key));
        } finally {
          await rm(/* turbopackIgnore: true */ temp, { force: true });
        }
      }
      if (campaign) {
        await client.query("UPDATE commerce.home_campaigns SET image_key=$2 WHERE id=$1", [id, image?.key ?? null]);
      } else if (category) {
        await client.query("UPDATE commerce.categories SET image_key=$2, image_alt=$3 WHERE id=$1", [id, image?.key ?? null, image ? alt : ""]);
      } else if (image) {
        await client.query(`
          INSERT INTO commerce.product_media (product_id, position, storage_key, alt_text) VALUES ($1,$2,$3,$4)
          ON CONFLICT (product_id, position) DO UPDATE SET storage_key=EXCLUDED.storage_key, alt_text=EXCLUDED.alt_text
        `, [id, position, image.key, alt]);
      } else {
        await client.query("DELETE FROM commerce.product_media WHERE product_id=$1 AND position=$2", [id, position]);
      }
      await audit(client, actor, campaign ? "campaign" : category ? "category" : "product", id, image ? "media_upload" : "media_remove", { position, key: image?.key });
      return {};
    });
  });
}
