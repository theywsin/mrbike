import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { parseArgs } from "node:util";
import { Client } from "pg";
import { importCatalog } from "./catalog/import.mjs";
import { validateCatalog } from "./catalog/validate.mjs";

async function main() {
  const { values, positionals } = parseArgs({
    options: { apply: { type: "boolean" }, "media-dir": { type: "string" } },
    allowPositionals: true,
  });
  if (positionals.length !== 1) {
    throw new Error("Usage: npm run catalog:import -- <catalog.json> [--media-dir <directory>] [--apply]");
  }
  const file = resolve(positionals[0]);
  const input = JSON.parse((await readFile(file, "utf8")).replace(/^\uFEFF/, ""));
  const catalog = await validateCatalog(input, values["media-dir"] ?? dirname(file));
  let errors = catalog.errors;
  if (!errors.length) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    try {
      await client.connect();
      errors = await importCatalog(client, catalog, {
        apply: values.apply,
        storage: resolve(process.env.CATALOG_MEDIA_DIR ?? ".data/catalog-media"),
      });
    } finally {
      await client.end();
    }
  }
  const committed = Boolean(values.apply && !errors.length);
  console.log(JSON.stringify({
    mode: values.apply ? "apply" : "preview",
    committed,
    productsValidated: catalog.products.length,
    variantsValidated: catalog.products.reduce((count, product) => count + product.variants.length, 0),
    errors,
  }, null, 2));
  if (errors.length) process.exitCode = 1;
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
