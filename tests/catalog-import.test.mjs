import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { Client } from "pg";

const run = promisify(execFile);

test("catalog CLI previews, applies, updates and rejects invalid imports atomically", async (t) => {
  const localUrl = new URL(process.env.DATABASE_URL);
  const admin = new Client({ connectionString: localUrl.href });
  await admin.connect();
  const name = `mrbike_catalog_test_${randomUUID().replaceAll("-", "")}`;
  let db;
  let created = false;
  t.after(async () => {
    try {
      if (db) await db.end();
      if (created) await admin.query(`DROP DATABASE "${name}"`);
    } finally {
      await admin.end();
    }
  });
  await admin.query(`CREATE DATABASE "${name}"`);
  created = true;
  localUrl.pathname = `/${name}`;
  db = new Client({ connectionString: localUrl.href });
  const workspace = await mkdtemp(join(tmpdir(), "mrbike-catalog-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const storage = join(workspace, "media");
  const env = { ...process.env, DATABASE_URL: localUrl.href, CATALOG_MEDIA_DIR: storage };
  await run(process.execPath, ["scripts/migrate.mjs"], { env });
  await db.connect();

  const fixture = "fixtures/catalog.sample.json";
  const catalog = async (input, ...options) => {
    const { stdout } = await run(process.execPath, [
      "scripts/import-catalog.mjs", input, "--media-dir", "public", ...options,
    ], { env });
    return JSON.parse(stdout);
  };
  const counts = async () => (await db.query(`
    SELECT (SELECT count(*)::int FROM commerce.products) AS products,
           (SELECT count(*)::int FROM commerce.variants) AS variants,
           (SELECT count(*)::int FROM commerce.product_media) AS media,
           (SELECT count(*)::int FROM commerce.product_redirects) AS redirects
  `)).rows[0];

  assert.deepEqual(await catalog(fixture), {
    mode: "preview", committed: false, productsValidated: 2, variantsValidated: 3, errors: [],
  });
  assert.deepEqual(await counts(), { products: 0, variants: 0, media: 0, redirects: 0 });
  await assert.rejects(readdir(storage), { code: "ENOENT" });

  assert.equal((await catalog(fixture, "--apply")).committed, true);
  assert.deepEqual(await counts(), { products: 2, variants: 3, media: 1, redirects: 1 });
  const getVariant = async () => (await db.query(`
    SELECT v.id, v.price_irr, v.compare_at_irr, i.on_hand
      FROM commerce.variants AS v JOIN commerce.inventory AS i ON i.variant_id = v.id
     WHERE sku = 'SAMPLE-MTB-M'
  `)).rows[0];
  const initial = await getVariant();
  assert.equal(initial.price_irr, "325000000");
  assert.equal(initial.compare_at_irr, "360000000");
  assert.equal(initial.on_hand, 4);
  const [storedFile] = await readdir(storage);
  assert.match(storedFile, /^[a-f0-9]{64}\.png$/);
  assert.deepEqual(await readFile(join(storage, storedFile)), await readFile("public/mr-bike.png"));

  await catalog(fixture, "--apply");
  assert.deepEqual(await counts(), { products: 2, variants: 3, media: 1, redirects: 1 });
  assert.deepEqual(await getVariant(), initial);

  const update = JSON.parse(await readFile(fixture, "utf8"));
  update.products[0].variants[0].price = "33000000";
  update.products[0].variants[0].stock = 3;
  const input = join(workspace, "input.json");
  await writeFile(input, JSON.stringify(update));
  await catalog(input, "--apply");
  assert.deepEqual(await getVariant(), { ...initial, price_irr: "330000000", on_hand: 3 });

  update.products[0].variants[0].stock = 2;
  update.products[1].slug = "sample-mountain-bike";
  await writeFile(input, JSON.stringify(update));
  await assert.rejects(catalog(input, "--apply"), (error) => {
    const report = JSON.parse(error.stdout);
    return report.committed === false && report.errors[0].row === 2;
  });

  update.products[1].slug = "sample-helmet";
  update.products[1].variants[0].stock = -1;
  await writeFile(input, JSON.stringify(update));
  await assert.rejects(catalog(input), (error) => /variants\[0\]\.stock/.test(error.stdout));

  update.products[1].variants[0].stock = 5;
  update.products[1].id = "foreign-product";
  update.products[1].slug = "foreign-product";
  await writeFile(input, JSON.stringify(update));
  await assert.rejects(catalog(input, "--apply"), (error) => {
    const report = JSON.parse(error.stdout);
    return report.committed === false && report.errors[0].row === 2 && /sku/.test(report.errors[0].message);
  });
  assert.equal((await getVariant()).on_hand, 3);

  await assert.rejects(db.query("UPDATE commerce.inventory SET on_hand = -1"), { code: "23514" });
  await assert.rejects(db.query("INSERT INTO commerce.inventory VALUES (gen_random_uuid(), 0, 0)"), { code: "23503" });
  assert.deepEqual(await counts(), { products: 2, variants: 3, media: 1, redirects: 1 });
});
