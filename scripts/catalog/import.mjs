import { randomUUID } from "node:crypto";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

async function saveProduct(client, source, product) {
  const { rows: [category] } = await client.query(
    `INSERT INTO commerce.categories (slug, name) VALUES ($1, $2)
     ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
    [product.category.slug, product.category.name],
  );
  let brandId = null;
  if (product.brand) {
    const { rows: [brand] } = await client.query(
      `INSERT INTO commerce.brands (slug, name) VALUES ($1, $2)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [product.brand.slug, product.brand.name],
    );
    brandId = brand.id;
  }

  const { rows: [saved] } = await client.query(
    `INSERT INTO commerce.products (source, source_id, category_id, brand_id, slug, title, description, specs, active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (source, source_id) DO UPDATE SET
       category_id = EXCLUDED.category_id, brand_id = EXCLUDED.brand_id, slug = EXCLUDED.slug,
       title = EXCLUDED.title, description = EXCLUDED.description, specs = EXCLUDED.specs, active = EXCLUDED.active
     RETURNING id`,
    [source, product.id, category.id, brandId, product.slug, product.title, product.description, product.specs, product.active],
  );

  for (const variant of product.variants) {
    const { rows: [savedVariant] } = await client.query(
      `INSERT INTO commerce.variants (product_id, source_id, sku, attributes, price_irr, compare_at_irr, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (product_id, source_id) DO UPDATE SET
         sku = EXCLUDED.sku, attributes = EXCLUDED.attributes, price_irr = EXCLUDED.price_irr,
         compare_at_irr = EXCLUDED.compare_at_irr, active = EXCLUDED.active
       RETURNING id`,
      [saved.id, variant.id, variant.sku, variant.attributes, variant.price, variant.compareAt, variant.active],
    );
    if (variant.image) await client.query("UPDATE commerce.variants SET image_key=$2,image_alt=$3 WHERE id=$1",
      [savedVariant.id, variant.image.key, variant.image.alt]);
    if (variant.preorder !== undefined) await client.query("UPDATE commerce.variants SET preorder=$2 WHERE id=$1", [savedVariant.id, variant.preorder]);
    await client.query(
      `INSERT INTO commerce.inventory (variant_id, on_hand) VALUES ($1, $2)
       ON CONFLICT (variant_id) DO UPDATE SET on_hand = EXCLUDED.on_hand`,
      [savedVariant.id, variant.stock],
    );
  }

  if (product.media !== undefined) {
    for (const [position, image] of product.media.entries()) {
      await client.query(
        `INSERT INTO commerce.product_media (product_id, position, storage_key, alt_text)
         VALUES ($1, $2, $3, $4) ON CONFLICT (product_id, position)
         DO UPDATE SET storage_key = EXCLUDED.storage_key, alt_text = EXCLUDED.alt_text`,
        [saved.id, position, image.key, image.alt],
      );
    }
    await client.query("DELETE FROM commerce.product_media WHERE product_id = $1 AND position >= $2",
      [saved.id, product.media.length]);
  }

  for (const path of product.legacyPaths) {
    const redirect = await client.query(
      `INSERT INTO commerce.product_redirects (old_path, product_id) VALUES ($1, $2)
       ON CONFLICT (old_path) DO UPDATE SET product_id = EXCLUDED.product_id
       WHERE product_redirects.product_id = EXCLUDED.product_id`,
      [path, saved.id],
    );
    if (!redirect.rowCount) throw new Error(`legacy path already points to another product: ${path}`);
  }
}

async function storeMedia(products, directory) {
  const files = new Map();
  for (const product of products) {
    for (const image of product.media ?? []) files.set(image.key, image.bytes);
    for (const { image } of product.variants) if (image) files.set(image.key, image.bytes);
  }
  if (!files.size) return;
  await mkdir(directory, { recursive: true });
  for (const [key, bytes] of files) {
    const temporary = join(directory, `.${randomUUID()}.tmp`);
    try {
      await writeFile(temporary, bytes, { flag: "wx" });
      await rename(temporary, join(directory, key));
    } finally {
      await rm(temporary, { force: true });
    }
  }
}

export async function importCatalog(client, catalog, { apply, storage }) {
  const errors = [...catalog.errors];
  if (errors.length) return errors;

  await client.query("BEGIN");
  try {
    await client.query("SELECT pg_advisory_xact_lock(426814, 1)");
    for (const product of catalog.products) {
      await client.query("SAVEPOINT catalog_row");
      try {
        await saveProduct(client, catalog.source, product);
      } catch (error) {
        if (error.code && !/^2[23]/.test(error.code)) throw error;
        await client.query("ROLLBACK TO SAVEPOINT catalog_row");
        errors.push({ row: product.row, id: product.id, message: error.detail ?? error.message });
      }
      await client.query("RELEASE SAVEPOINT catalog_row");
    }
    if (apply && !errors.length) {
      await storeMedia(catalog.products, storage);
      await client.query("COMMIT");
    } else {
      await client.query("ROLLBACK");
    }
    return errors;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
