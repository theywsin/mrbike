import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { resolve, sep } from "node:path";

function object(value, field) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${field} must be an object`);
  }
  return value;
}

function text(value, field) {
  if (typeof value !== "string" || !value.trim() || value.includes("\0")) {
    throw new Error(`${field} must be nonempty text`);
  }
  return value.trim();
}

function slug(value, field) {
  const clean = text(value, field);
  if (!/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(clean)) {
    throw new Error(`${field} must contain letters, digits or single hyphens`);
  }
  return clean;
}

function list(value, field) {
  if (!Array.isArray(value)) throw new Error(`${field} must be an array`);
  return value;
}

function namedSlug(value, field) {
  object(value, field);
  return { slug: slug(value.slug, `${field}.slug`), name: text(value.name, `${field}.name`) };
}

function amount(value, multiplier, field) {
  const digits = Number.isSafeInteger(value) ? String(value) : value;
  if (typeof digits !== "string" || !/^\d{1,19}$/.test(digits)) {
    throw new Error(`${field} must be a nonnegative integer`);
  }
  const rial = BigInt(digits) * multiplier;
  if (rial > 9223372036854775807n) throw new Error(`${field} exceeds PostgreSQL bigint`);
  return rial.toString();
}

function active(value, field) {
  if (value === undefined) return true;
  if (typeof value !== "boolean") throw new Error(`${field} must be a boolean`);
  return value;
}

function parseVariant(input, multiplier, index) {
  const field = `variants[${index}]`;
  object(input, field);
  const price = amount(input.price, multiplier, `${field}.price`);
  const compareAt = input.compareAt == null ? null : amount(input.compareAt, multiplier, `${field}.compareAt`);
  if (compareAt !== null && BigInt(compareAt) <= BigInt(price)) {
    throw new Error(`${field}.compareAt must exceed price`);
  }
  if (!Number.isInteger(input.stock) || input.stock < 0 || input.stock > 2147483647) {
    throw new Error(`${field}.stock must be an integer from 0 to 2147483647`);
  }
  return {
    id: text(input.id, `${field}.id`),
    sku: text(input.sku, `${field}.sku`),
    attributes: object(input.attributes ?? {}, `${field}.attributes`),
    price,
    compareAt,
    stock: input.stock,
    active: active(input.active, `${field}.active`),
    ...(input.preorder !== undefined && { preorder: active(input.preorder, `${field}.preorder`) }),
  };
}

function oldPath(value) {
  const path = text(value, "legacyPaths entry");
  if (!/^\/(?!\/)[^?#\\\s]*$/u.test(path) || path === "/" ||
      /(?:^|\/)\.{1,2}(?:\/|$)|%(?:2f|5c|2e|0[0-9a-f]|1[0-9a-f]|7f)/i.test(path)) {
    throw new Error("legacyPaths entries must be safe local paths");
  }
  return path;
}

async function readMedia(file, root) {
  const base = await realpath(root);
  const path = await realpath(resolve(base, file));
  if (!path.startsWith(base + sep)) throw new Error("media file is outside --media-dir");
  const metadata = await stat(path);
  if (!metadata.isFile() || metadata.size > 10 * 1024 * 1024) {
    throw new Error("media must be a regular file of at most 10 MiB");
  }
  const bytes = await readFile(path);
  let extension;
  if (bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) extension = "png";
  else if (bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))) extension = "jpg";
  else if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") extension = "webp";
  else throw new Error("media must be PNG, JPEG or WebP");
  return { key: `${createHash("sha256").update(bytes).digest("hex")}.${extension}`, bytes };
}

function claim(seen, field, key) {
  if (seen.has(key)) throw new Error(`duplicate ${field}: ${key}`);
  seen.add(key);
}

export async function validateCatalog(document, mediaRoot) {
  object(document, "catalog");
  if (document.version !== 1) throw new Error("catalog.version must be 1");
  const source = slug(document.source, "source");
  if (!["IRR", "IRT"].includes(document.currency)) throw new Error("currency must be IRR or IRT");
  const multiplier = document.currency === "IRT" ? 10n : 1n;
  const rows = list(document.products, "products");
  const products = [];
  const errors = [];
  const files = new Map();
  const productIds = new Set();
  const slugs = new Set();
  const skus = new Set();
  const redirects = new Set();
  const labels = new Map();

  for (const [index, input] of rows.entries()) {
    const row = index + 1;
    try {
      object(input, "product");
      const id = text(input.id, "id");
      const productSlug = slug(input.slug, "slug");
      const title = text(input.title, "title");
      const description = input.description === "" || input.description == null
        ? "" : text(input.description, "description");
      const category = namedSlug(input.category, "category");
      const brand = input.brand == null ? null : namedSlug(input.brand, "brand");
      const specs = object(input.specs ?? {}, "specs");
      const variants = list(input.variants, "variants").map((variant, i) => parseVariant(variant, multiplier, i));
      if (!variants.length) throw new Error("variants must contain at least one entry");
      const legacyPaths = list(input.legacyPaths ?? [], "legacyPaths").map(oldPath);
      const media = input.media === undefined ? undefined : [];
      async function mediaEntry(entry) {
        object(entry, "media entry");
        const file = text(entry.file, "media.file");
        const alt = entry.alt == null || entry.alt === "" ? "" : text(entry.alt, "media.alt");
        if (!files.has(file)) files.set(file, await readMedia(file, mediaRoot));
        return { ...files.get(file), alt };
      }
      for (const entry of list(input.media === undefined ? [] : input.media, "media")) media.push(await mediaEntry(entry));
      for (const [index, raw] of input.variants.entries()) {
        if (raw.image !== undefined) variants[index].image = await mediaEntry(raw.image);
      }
      const enabled = active(input.active, "active");
      claim(productIds, "product id", id);
      claim(slugs, "product slug", productSlug);
      const variantIds = new Set();
      for (const variant of variants) {
        claim(variantIds, "variant id", variant.id);
        claim(skus, "SKU", variant.sku);
      }
      for (const path of legacyPaths) claim(redirects, "legacy path", path);
      for (const [kind, value] of [["category", category], ["brand", brand]]) {
        if (!value) continue;
        const key = `${kind}:${value.slug}`;
        if (labels.has(key) && labels.get(key) !== value.name) throw new Error(`inconsistent name for ${key}`);
        labels.set(key, value.name);
      }
      products.push({ row, id, slug: productSlug, title, description, specs, category, brand, variants, legacyPaths, media, active: enabled });
    } catch (error) {
      errors.push({ row, message: error.message });
    }
  }

  return { source, products, errors };
}
