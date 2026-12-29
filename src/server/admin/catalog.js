import "server-only";
import { normalizedSearchSql, normalizeSearchText } from "@/server/search-normalization.mjs";
import { randomUUID } from "node:crypto";
import { getDatabase } from "@/server/db";
import { CommerceError } from "@/server/commerce/cart";
import { inTransaction } from "@/server/commerce/reservations.mjs";
import { audit } from "./access";
import { hasMedia } from "./media-library";
import { bool, integer, invalid, missing, objectField, slug, text, uuid } from "./fields";

const taxonomyTables = { category: "categories", brand: "brands" };

export async function taxonomy() {
  const db = getDatabase();
  const [categories, brands] = await Promise.all([
    db.query("SELECT id, name, slug, parent_id, position, description, image_key, image_alt, filter_keys, seo_title, seo_description, seo_data FROM commerce.categories ORDER BY position, name, id"),
    db.query("SELECT * FROM commerce.brands ORDER BY position, name, id"),
  ]);
  return { categories: categories.rows, brands: brands.rows };
}

export async function productList(q, page) {
  const { rows } = await getDatabase().query(`
    SELECT p.id, p.title, p.slug, p.active, c.name AS category
    FROM commerce.products p JOIN commerce.categories c ON c.id = p.category_id
    WHERE strpos(${normalizedSearchSql("p.title || ' ' || p.slug")}, $1) > 0 OR EXISTS (
      SELECT 1 FROM commerce.variants v WHERE v.product_id = p.id AND strpos(${normalizedSearchSql("v.sku")}, $1) > 0
    )
    ORDER BY p.created_at DESC, p.id LIMIT 26 OFFSET $2
  `, [normalizeSearchText(q), (page - 1) * 25]);
  return { rows: rows.slice(0, 25), more: rows.length > 25 };
}

export async function adminProduct(id) {
  uuid(id);
  const db = getDatabase();
  const { rows: [product] } = await db.query("SELECT * FROM commerce.products WHERE id = $1", [id]);
  if (!product) return null;
  const [variants, media] = await Promise.all([
    db.query(`
      SELECT v.*, i.on_hand, i.reserved FROM commerce.variants v
      LEFT JOIN commerce.inventory i ON i.variant_id = v.id
      WHERE v.product_id = $1 ORDER BY v.sku
    `, [id]),
    db.query("SELECT position, storage_key, alt_text FROM commerce.product_media WHERE product_id = $1 ORDER BY position", [id]),
  ]);
  return { ...product, variants: variants.rows, media: media.rows };
}

async function saveCategory(client, actor, input, [name, categorySlug]) {
  const id = input.id ? uuid(input.id) : null;
  await client.query("LOCK TABLE commerce.categories IN SHARE ROW EXCLUSIVE MODE");
  const { rows: [previous] } = id ? await client.query(
    "SELECT parent_id, description, position, filter_keys, seo_title, seo_description FROM commerce.categories WHERE id = $1", [id],
  ) : { rows: [] };
  if (id && !previous) missing();

  const parent = input.parent_id === undefined ? previous?.parent_id ?? null : input.parent_id ? uuid(input.parent_id) : null;
  const description = input.description === undefined ? previous?.description ?? "" : text(input.description, 1200, true);
  const position = input.position === undefined ? previous?.position ?? 0 : integer(input.position, 99999n);
  if (id && parent) {
    const { rows: [tree] } = await client.query(`
      WITH RECURSIVE ancestors(id, parent_id) AS (
        SELECT id, parent_id FROM commerce.categories WHERE id = $1
        UNION
        SELECT c.id, c.parent_id FROM commerce.categories c JOIN ancestors a ON c.id = a.parent_id
      )
      SELECT EXISTS (SELECT 1 FROM ancestors WHERE id = $2) AS cycle
    `, [parent, id]);
    if (tree.cycle) throw new CommerceError("CATEGORY_CYCLE", 400);
  }
  const filterKeys = input.filter_keys === undefined ? previous?.filter_keys ?? [] :
    [...new Set(text(input.filter_keys, 520, true).split(/[,،\n]/).map((key) => key.trim()).filter(Boolean))];
  if (filterKeys.length > 8 || filterKeys.some((key) => key.length > 60)) invalid();
  const seoTitle = input.seo_title === undefined ? previous?.seo_title ?? "" : text(input.seo_title, 70, true);
  const seoDescription = input.seo_description === undefined ? previous?.seo_description ?? "" : text(input.seo_description, 180, true);
  const values = [name, categorySlug, parent, description, position, filterKeys, seoTitle, seoDescription];
  const { rows: [row] } = id
    ? await client.query(`
      UPDATE commerce.categories SET name=$1, slug=$2, parent_id=$3, description=$4, position=$5, filter_keys=$6, seo_title=$7, seo_description=$8
      WHERE id=$9 RETURNING id
    `, [...values, id])
    : await client.query(`
      INSERT INTO commerce.categories(name,slug,parent_id,description,position,filter_keys,seo_title,seo_description)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id
    `, values);
  await audit(client, actor, "category", row.id, "save", { name, slug: categorySlug, parent, description, position, filterKeys, seoTitle, seoDescription });
  return { id: row.id };
}

async function taxonomyImage(client, input, id) {
  if (!input.initial_image_key) return;
  if (!await hasMedia(input.initial_image_key)) invalid();
  const table = taxonomyTables[input.kind];
  await client.query(`UPDATE commerce.${table} SET image_key=$2,image_alt=$3 WHERE id=$1`,
    [id, input.initial_image_key, text(input.initial_image_alt, 240, true)]);
}

export function saveTaxonomy(actor, input) {
  const table = Object.hasOwn(taxonomyTables, input.kind) && taxonomyTables[input.kind];
  if (!table) invalid();
  return inTransaction(getDatabase(), async (client) => {
    if (input.kind === "brand" && input.action === "delete") {
      const id = uuid(input.id);
      const result = await client.query("SELECT id FROM commerce.brands WHERE id=$1 FOR UPDATE", [id]);
      if (!result.rowCount) missing();
      await client.query("UPDATE commerce.products SET brand_id=NULL WHERE brand_id=$1", [id]);
      await client.query("DELETE FROM commerce.brands WHERE id=$1", [id]);
      await audit(client, actor, "brand", id, "delete", {});
      return { id };
    }
    const values = [text(input.name, 120), slug(input.slug)];
    if (input.kind === "category") {
      const row = await saveCategory(client, actor, input, values);
      await taxonomyImage(client, input, row.id);
      return row;
    }
    const fields = [...values, input.description === undefined ? null : text(input.description, 1200, true),
      input.position === undefined ? null : integer(input.position, 99999n),
      input.seo_title === undefined ? null : text(input.seo_title, 70, true),
      input.seo_description === undefined ? null : text(input.seo_description, 180, true)];
    const { rows: [row] } = input.id ?
      await client.query(`UPDATE commerce.brands SET name=$1, slug=$2, description=coalesce($3,description),
        position=coalesce($4,position),seo_title=coalesce($5,seo_title),seo_description=coalesce($6,seo_description)
        WHERE id=$7 RETURNING id`, [...fields, uuid(input.id)]) :
      await client.query(`INSERT INTO commerce.brands (name,slug,description,position,seo_title,seo_description)
        VALUES ($1,$2,coalesce($3,\x27\x27),coalesce($4,0),coalesce($5,\x27\x27),coalesce($6,\x27\x27)) RETURNING id`, fields);
    if (!row) missing();
    await taxonomyImage(client, input, row.id);
    await audit(client, actor, input.kind, row.id, "save", { name: values[0], slug: values[1] });
    return { id: row.id };
  });
}

export function saveProduct(actor, input) {
  const values = [
    text(input.title, 180), slug(input.slug), uuid(input.category_id),
    input.brand_id ? uuid(input.brand_id) : null, text(input.description, 2500, true),
    objectField(input.specs), bool(input.active),
    input.warranty_text === undefined ? null : text(input.warranty_text, 1200, true),
    input.return_policy_text === undefined ? null : text(input.return_policy_text, 1200, true),
  ];
  return inTransaction(getDatabase(), async (client) => {
    let product;
    if (input.id) {
      const id = uuid(input.id);
      const { rows: [previous] } = await client.query("SELECT slug FROM commerce.products WHERE id = $1 FOR UPDATE", [id]);
      if (!previous) missing();
      ({ rows: [product] } = await client.query(`
        UPDATE commerce.products SET title=$1, slug=$2, category_id=$3, brand_id=$4,
          description=$5, specs=$6, active=$7, warranty_text=coalesce($8, warranty_text),
          return_policy_text=coalesce($9, return_policy_text) WHERE id=$10
        RETURNING id, warranty_text, return_policy_text
      `, [...values, id]));
      if (previous.slug !== values[1]) {
        await client.query(`
          INSERT INTO commerce.product_redirects (old_path, product_id) VALUES ($1, $2)
          ON CONFLICT (old_path) DO NOTHING
        `, [`/product/${encodeURIComponent(previous.slug)}`, id]);
      }
    } else {
      ({ rows: [product] } = await client.query(`
        INSERT INTO commerce.products (title, slug, category_id, brand_id, description, specs, active, warranty_text, return_policy_text, source, source_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,coalesce($8, ''),coalesce($9, ''),'admin',$10)
        RETURNING id, warranty_text, return_policy_text
      `, [...values, randomUUID()]));
    }
    if (!input.id && input.initial_image_key) {
      if (!await hasMedia(input.initial_image_key)) invalid();
      await client.query("INSERT INTO commerce.product_media(product_id,position,storage_key,alt_text) VALUES ($1,0,$2,$3)",
        [product.id, input.initial_image_key, text(input.initial_image_alt, 240, true)]);
    }
    if (!input.id && input.gallery?.length) await appendImages(client, product.id, input.gallery);
    if (!input.id && input.variants !== undefined) {
      if (!Array.isArray(input.variants) || input.variants.length < 1 || input.variants.length > 25 ||
          !["simple", "variable"].includes(input.product_kind) || (input.product_kind === "simple" && input.variants.length !== 1)) invalid();
      const combinations = new Set();
      let axisKeys;
      for (const row of input.variants) {
        objectField(row);
        const attributes = input.product_kind === "simple" ? {} : objectField(row.attributes);
        const keys = Object.keys(attributes).sort();
        if (input.product_kind === "variable" && (!keys.length || keys.length > 10 || keys.some((key) =>
          !key.trim() || key.length > 60 || typeof attributes[key] !== "string" || !attributes[key].trim() || attributes[key].length > 100))) {
          throw new CommerceError("VARIANT_ATTRIBUTES", 400);
        }
        const axes = JSON.stringify(keys);
        const combination = JSON.stringify(keys.map((key) => attributes[key]));
        if ((axisKeys && axes !== axisKeys) || combinations.has(combination)) throw new CommerceError("VARIANT_ATTRIBUTES", 400);
        axisKeys = axes;
        combinations.add(combination);
        await writeVariant(client, actor, { ...row, id: null, product_id: product.id, attributes });
      }
    }
    await audit(client, actor, "product", product.id, "save", {
      slug: values[1], active: values[6], warrantyText: product.warranty_text, returnPolicyText: product.return_policy_text,
    });
    return { id: product.id };
  });
}

export function saveVariant(actor, input) {
  return inTransaction(getDatabase(), (client) => writeVariant(client, actor, input));
}

async function writeVariant(client, actor, input) {
  const product = uuid(input.product_id);
  const sku = text(input.sku, 100);
  const price = integer(input.price_irr, 9223372036854775807n);
  const compare = input.compare_at_irr === "" || input.compare_at_irr == null ? null : integer(input.compare_at_irr, 9223372036854775807n);
  if (compare !== null && BigInt(compare) <= BigInt(price)) invalid();
  const stock = Number(integer(input.on_hand, 2147483647n));
  const values = [sku, objectField(input.attributes), price, compare, bool(input.active)];
    let id;
    let before = null;
    if (input.id) {
      id = uuid(input.id);
      const { rows: [inventory] } = await client.query("SELECT on_hand, reserved FROM commerce.inventory WHERE variant_id=$1 FOR UPDATE", [id]);
      const { rows: [variant] } = await client.query(`
        SELECT price_irr, compare_at_irr, active FROM commerce.variants WHERE id=$1 AND product_id=$2 FOR UPDATE
      `, [id, product]);
      if (!variant) missing();
      if (stock < (inventory?.reserved ?? 0)) throw new CommerceError("RESERVED_STOCK");
      before = { ...variant, on_hand: inventory?.on_hand ?? null };
      await client.query(`
        UPDATE commerce.variants SET sku=$1, attributes=$2, price_irr=$3, compare_at_irr=$4, active=$5 WHERE id=$6
      `, [...values, id]);
    } else {
      const { rows: [row] } = await client.query(`
        INSERT INTO commerce.variants (sku, attributes, price_irr, compare_at_irr, active, product_id, source_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id
      `, [...values, product, randomUUID()]);
      id = row.id;
    }
    if (!input.id && input.image_key) {
      if (!await hasMedia(input.image_key)) invalid();
      await client.query("UPDATE commerce.variants SET image_key=$2,image_alt=$3 WHERE id=$1",
        [id, input.image_key, text(input.image_alt, 240, true)]);
    }
    if (input.preorder !== undefined) await client.query("UPDATE commerce.variants SET preorder=$2 WHERE id=$1", [id, bool(input.preorder)]);
    const parcelKeys = ["weight_g", "length_mm", "width_mm", "height_mm"];
    const supplied = parcelKeys.filter((key) => input[key] !== undefined);
    if (supplied.length) {
      const parcel = supplied.map((key) => input[key] === "" ? null : integer(input[key], 2147483647n));
      await client.query(`UPDATE commerce.variants SET ${supplied.map((key, index) => `${key}=$${index + 2}`).join(", ")} WHERE id=$1`, [id, ...parcel]);
    }
    await client.query(`
      INSERT INTO commerce.inventory (variant_id, on_hand) VALUES ($1,$2)
      ON CONFLICT (variant_id) DO UPDATE SET on_hand=EXCLUDED.on_hand
    `, [id, stock]);
    await audit(client, actor, "variant", id, "save", {
      before, after: { price_irr: price, compare_at_irr: compare, active: values[4], on_hand: stock },
    });
    return { id };
}

async function appendImages(client, id, images) {
  if (!Array.isArray(images) || !images.length || images.length > 100) invalid();
  const { rows } = await client.query(`
    SELECT n AS position FROM generate_series(0,99) n
    WHERE NOT EXISTS (SELECT 1 FROM commerce.product_media WHERE product_id=$1 AND position=n)
    ORDER BY (n <= coalesce((SELECT max(position) FROM commerce.product_media WHERE product_id=$1),-1)), n
    LIMIT $2`, [id, images.length]);
  if (rows.length < images.length) throw new CommerceError("IMAGE_GALLERY_FULL", 400);
  for (const [i, image] of images.entries()) {
    if (!await hasMedia(image?.key)) invalid();
    await client.query("INSERT INTO commerce.product_media(product_id,position,storage_key,alt_text) VALUES ($1,$2,$3,$4)",
      [id, rows[i].position, image.key, text(image.alt ?? "", 240, true)]);
  }
}

export function saveGallery(actor, input) {
  const id = uuid(input.product);
  return inTransaction(getDatabase(), async (client) => {
    const product = await client.query("SELECT id FROM commerce.products WHERE id=$1 FOR UPDATE", [id]);
    if (!product.rowCount) missing();
    await appendImages(client, id, input.gallery);
    await audit(client, actor, "product", id, "media_upload", { count: input.gallery.length });
    return { id };
  });
}
