import "server-only";
import { getDatabase } from "./db";

const preview = process.env.CATALOG_DEMO === "1";
const pageSize = 12;

const demoCategories = [
  { slug: "city-road", name: "دوچرخه شهری و جاده‌ای", art: "road" },
  { slug: "mountain-bikes", name: "دوچرخه کوهستان", art: "mountain" },
  { slug: "parts", name: "قطعات یدکی و لوازم فنی", art: "parts" },
  { slug: "accessories", name: "لوازم جانبی و تجهیزات", art: "helmet" },
];

const demoProducts = [
  { slug: "demo-gravel", title: "دوچرخه جاده‌ای گراول", model: "Gravel 700", price: "468000000", compare_at: "520000000", category: "city-road", art: "road", stock: 5 },
  { slug: "demo-mountain", title: "دوچرخه کوهستان هاردتیل", model: "Trail 29", price: "325000000", compare_at: "360000000", category: "mountain-bikes", art: "mountain", stock: 4 },
  { slug: "demo-cassette", title: "خودرو دوچرخه ۱۲ سرعته", model: "Trail Cassette 12S", price: "37500000", category: "parts", art: "parts", stock: 6 },
  { slug: "demo-helmet", title: "کلاه دوچرخه‌سواری کوهستان", model: "Trail Helmet", price: "14500000", category: "accessories", art: "helmet", stock: 0 },
].map((product) => ({ ...product, brand: "نمونه", brand_slug: "demo", available: product.stock > 0 }));

const cardFields = (matchedVariant = false) => `
  p.id, p.slug, p.title, p.specs->>'model' AS model, c.slug AS category,
  b.name AS brand, b.slug AS brand_slug, v.price_irr::text AS price,
  v.compare_at_irr::text AS compare_at,
  ${matchedVariant ? "coalesce(v.in_stock, false)" : `EXISTS (SELECT 1 FROM commerce.variants av
          JOIN commerce.inventory ai ON ai.variant_id = av.id
          WHERE av.product_id = p.id AND av.active AND ai.on_hand > ai.reserved)`} AS available,
  (SELECT storage_key FROM commerce.product_media WHERE product_id = p.id ORDER BY position LIMIT 1) AS image
`;

const productTables = (variantFilter = "") => `
  FROM commerce.products p
  JOIN commerce.categories c ON c.id = p.category_id
  LEFT JOIN commerce.brands b ON b.id = p.brand_id
  LEFT JOIN LATERAL (
    SELECT variant.price_irr, variant.compare_at_irr, COALESCE(i.on_hand > i.reserved, false) AS in_stock
    FROM commerce.variants variant
    LEFT JOIN commerce.inventory i ON i.variant_id = variant.id
    WHERE variant.product_id = p.id AND variant.active ${variantFilter}
    ORDER BY COALESCE(i.on_hand > i.reserved, false) DESC, variant.price_irr, variant.id LIMIT 1
  ) v ON true
`;

async function isDemo() {
  if (!preview) return false;
  const { rows } = await getDatabase().query("SELECT EXISTS (SELECT 1 FROM commerce.products WHERE active) AS present");
  return !rows[0].present;
}

export async function categories() {
  if (await isDemo()) return demoCategories;
  const { rows } = await getDatabase().query("SELECT c.slug, c.name, c.description, c.image_key, c.image_alt, parent.slug AS parent_slug FROM commerce.categories c LEFT JOIN commerce.categories parent ON parent.id = c.parent_id ORDER BY c.position, c.name, c.id");
  return rows.map((item) => ({ ...item, art: demoCategories.find(({ slug }) => slug === item.slug)?.art }));
}

export async function brands() {
  if (await isDemo()) return [{ slug: "demo", name: "نمونه" }];
  return (await getDatabase().query("SELECT slug, name FROM commerce.brands ORDER BY name")).rows;
}

export async function searchCatalog(input = {}) {
  const { q = "", category = "", brand = "", available = false, discounted = false, sort = "latest", page = 1, min = null, max = null, size = "", color = "" } = input;
  if (await isDemo()) {
    const term = q.toLocaleLowerCase("fa");
    const results = demoProducts.filter((item) =>
      sort !== "best-selling" && !size && !color &&
      (min === null || BigInt(item.price) >= BigInt(min)) && (max === null || BigInt(item.price) <= BigInt(max)) &&
      (!term || `${item.title} ${item.model} ${item.brand}`.toLocaleLowerCase("fa").includes(term)) &&
      (!category || item.category === category) && (!brand || item.brand_slug === brand) &&
      (!available || item.available) && (!discounted || item.compare_at));
    if (sort === "price-up") results.sort((a, b) => Number(a.price) - Number(b.price));
    if (sort === "price-down") results.sort((a, b) => Number(b.price) - Number(a.price));
    return { products: results.slice((page - 1) * pageSize, page * pageSize), pages: Math.max(1, Math.ceil(results.length / pageSize)), total: results.length, demo: true };
  }
  const sales = sort === "best-selling";
  const order = sales ? "sales.quantity DESC, p.created_at DESC" : sort === "price-up" ? "v.price_irr ASC NULLS LAST" :
    sort === "price-down" ? "v.price_irr DESC NULLS LAST" : "p.created_at DESC";
  const { rows: [result] } = await getDatabase().query(`
    WITH RECURSIVE category_tree(id) AS (
      SELECT id FROM commerce.categories WHERE slug = $2
      UNION
      SELECT child.id FROM commerce.categories child JOIN category_tree parent ON child.parent_id = parent.id
    ), filtered AS (
      SELECT ${cardFields(true)}, row_number() OVER (ORDER BY ${order}, p.id) AS position
      ${productTables(`AND (NOT $7 OR variant.compare_at_irr IS NOT NULL)
        AND ($8::bigint IS NULL OR variant.price_irr >= $8)
        AND ($9::bigint IS NULL OR variant.price_irr <= $9)
        AND ($10 = '' OR lower(coalesce(variant.attributes->>'سایز', variant.attributes->>'size', '')) = lower($10))
        AND ($11 = '' OR lower(coalesce(variant.attributes->>'رنگ', variant.attributes->>'color', '')) = lower($11))
        AND (NOT $4 OR i.on_hand > i.reserved)`)}
      ${sales ? `JOIN LATERAL (
        SELECT sum(oi.quantity) AS quantity
        FROM commerce.variants sv
        JOIN commerce.order_items oi ON oi.variant_id = sv.id
        JOIN commerce.orders o ON o.id = oi.order_id AND o.status = 'paid'
        WHERE sv.product_id = p.id
      ) sales ON sales.quantity > 0` : ""}
      WHERE p.active AND ($1 = '' OR strpos(lower(concat_ws(' ', p.title, p.specs->>'model', b.name)), lower($1)) > 0
        OR EXISTS (SELECT 1 FROM commerce.variants sv WHERE sv.product_id = p.id AND sv.active AND strpos(lower(sv.sku), lower($1)) > 0))
        AND ($2 = '' OR c.id IN (SELECT id FROM category_tree)) AND ($3 = '' OR b.slug = $3)
        AND (v.price_irr IS NOT NULL OR (NOT $4 AND NOT $7 AND $8 IS NULL AND $9 IS NULL AND $10 = '' AND $11 = ''))
    )
    SELECT (SELECT count(*)::int FROM filtered) AS total,
      COALESCE((SELECT json_agg(items ORDER BY position) FROM (
        SELECT * FROM filtered ORDER BY position LIMIT $5 OFFSET $6
      ) items), '[]'::json) AS products
  `, [q, category, brand, available, pageSize, (page - 1) * pageSize, discounted, min, max, size, color]);
  return { products: result.products, total: result.total, pages: Math.max(1, Math.ceil(result.total / pageSize)), demo: false };
}

export async function productBySlug(slug) {
  if (await isDemo()) {
    const item = demoProducts.find((product) => product.slug === slug);
    if (!item) return null;
    return {
      ...item, demo: true, description: "این محصول نمونه برای بررسی نمایش مشخصات، قیمت و انتخاب گونه در فروشگاه است.",
      specs: { "مدل": item.model, "برند": "نمونه" }, media: [],
      variants: (item.art === "mountain" ? ["M", "L"] : ["استاندارد"]).map((size, index) => ({
        id: size, sku: `DEMO-${item.art.toUpperCase()}-${index + 1}`, attributes: { سایز: size },
        price: item.price, compare_at: item.compare_at, stock: index > 0 ? 0 : item.stock,
      })),
    };
  }
  const { rows } = await getDatabase().query(`
    SELECT ${cardFields()}, p.description, p.specs,
      COALESCE((SELECT json_agg(json_build_object('key', storage_key, 'alt', alt_text) ORDER BY position)
                FROM commerce.product_media WHERE product_id = p.id), '[]'::json) AS media,
      COALESCE((SELECT json_agg(json_build_object('id', v.id, 'sku', v.sku, 'attributes', v.attributes,
                'price', v.price_irr::text, 'compare_at', v.compare_at_irr::text,
                'stock', COALESCE(i.on_hand - i.reserved, 0)) ORDER BY v.price_irr, v.sku)
                FROM commerce.variants v LEFT JOIN commerce.inventory i ON i.variant_id = v.id
                WHERE v.product_id = p.id AND v.active), '[]'::json) AS variants
    ${productTables()} WHERE p.slug = $1 AND p.active
  `, [slug]);
  return rows[0] ?? null;
}

export async function legacyProduct(path, encodedPath) {
  const { rows } = await getDatabase().query(`
    SELECT p.slug FROM commerce.product_redirects r JOIN commerce.products p ON r.product_id = p.id
    WHERE p.active AND r.old_path IN ($1, $2) ORDER BY (r.old_path = $1) DESC LIMIT 1
  `, [path, encodedPath]);
  return rows[0]?.slug;
}

export async function catalogVariantOptions() {
  if (await isDemo()) return { sizes: [], colors: [] };
  const { rows } = await getDatabase().query(`
    SELECT DISTINCT coalesce(v.attributes->>'سایز', v.attributes->>'size') AS size,
      coalesce(v.attributes->>'رنگ', v.attributes->>'color') AS color
    FROM commerce.variants v JOIN commerce.products p ON p.id = v.product_id
    WHERE p.active AND v.active
  `);
  const collect = (key) => [...new Set(rows.map((row) => row[key]).filter((value) => value && value.length <= 60))]
    .sort((a, b) => a.localeCompare(b, "fa"));
  return { sizes: collect("size"), colors: collect("color") };
}
