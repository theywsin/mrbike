import "server-only";
import { getDatabase } from "./db";
import { correctSearchTerm } from "./search-correction.mjs";
import { normalizeSearchText, normalizedSearchSql } from "./search-normalization.mjs";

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

const cardFields = (variantFilter = "") => `
  p.id, p.slug, p.title, p.specs->>'model' AS model, c.slug AS category,
  b.name AS brand, b.slug AS brand_slug, v.price_irr::text AS price,
  v.compare_at_irr::text AS compare_at,
  ${variantFilter ? "coalesce(v.in_stock, false)" : `EXISTS (SELECT 1 FROM commerce.variants av
          JOIN commerce.inventory ai ON ai.variant_id = av.id
          WHERE av.product_id = p.id AND av.active AND NOT av.preorder AND ai.on_hand > ai.reserved)`} AS available,
  v.id AS variant_id,
  coalesce(v.image_key, (SELECT storage_key FROM commerce.product_media WHERE product_id = p.id ORDER BY position LIMIT 1)) AS image,
  COALESCE((SELECT json_agg(json_build_object('id', variant.id, 'attributes', variant.attributes, 'price', variant.price_irr::text, 'sku', variant.sku) ORDER BY variant.price_irr,variant.sku)
    FROM commerce.variants variant JOIN commerce.inventory i ON i.variant_id=variant.id
    WHERE variant.product_id=p.id AND variant.active AND NOT variant.preorder AND i.on_hand>i.reserved ${variantFilter}), '[]'::json) AS cart_variants
`;

const productTables = (variantFilter = "") => `
  FROM commerce.products p
  JOIN commerce.categories c ON c.id = p.category_id
  LEFT JOIN commerce.brands b ON b.id = p.brand_id
  LEFT JOIN LATERAL (
    SELECT variant.id, variant.image_key, variant.price_irr, variant.compare_at_irr, COALESCE(i.on_hand > i.reserved AND NOT variant.preorder, false) AS in_stock
    FROM commerce.variants variant
    LEFT JOIN commerce.inventory i ON i.variant_id = variant.id
    WHERE variant.product_id = p.id AND variant.active ${variantFilter}
    ORDER BY COALESCE(i.on_hand > i.reserved AND NOT variant.preorder, false) DESC, variant.price_irr, variant.sku LIMIT 1
  ) v ON true
`;

async function isDemo() {
  if (!preview) return false;
  const { rows } = await getDatabase().query("SELECT EXISTS (SELECT 1 FROM commerce.products WHERE active) AS present");
  return !rows[0].present;
}

export async function categories({ withCover = false, storefrontOnly = false } = {}) {
  if (await isDemo()) return demoCategories;
  const { rows } = await getDatabase().query(`SELECT c.slug, c.name, c.description, c.seo_title, c.seo_description, c.seo_data, c.filter_keys, ${withCover ? `coalesce(c.image_key, (
    SELECT media.storage_key FROM commerce.products product
    JOIN commerce.product_media media ON media.product_id = product.id
    WHERE product.category_id = c.id AND product.active AND (NOT $1 OR product.source IS DISTINCT FROM 'mrbike-sample')
    ORDER BY product.created_at DESC, product.id, media.position LIMIT 1
  ))` : "c.image_key"} AS image_key, c.image_alt, parent.slug AS parent_slug FROM commerce.categories c LEFT JOIN commerce.categories parent ON parent.id = c.parent_id
    WHERE NOT $1::boolean OR c.id IN (
      WITH RECURSIVE visible(id) AS (
        SELECT category_id FROM commerce.products WHERE active AND source IS DISTINCT FROM 'mrbike-sample'
        UNION
        SELECT ancestor.parent_id FROM commerce.categories ancestor JOIN visible ON visible.id = ancestor.id
      ) SELECT id FROM visible
    ) ORDER BY c.position, c.name, c.id`, [storefrontOnly && !preview]);
  return rows.map((item) => ({ ...item, art: demoCategories.find(({ slug }) => slug === item.slug)?.art }));
}

export async function brands({ storefrontOnly = false } = {}) {
  if (await isDemo()) return [{ slug: "demo", name: "نمونه" }];
  return (await getDatabase().query(`SELECT slug, name, image_key, image_alt FROM commerce.brands b
    WHERE NOT $1::boolean OR EXISTS (
      SELECT 1 FROM commerce.products p WHERE p.brand_id = b.id AND p.active
        AND p.source IS DISTINCT FROM 'mrbike-sample'
    ) ORDER BY position,name,id`, [storefrontOnly && !preview])).rows;
}

export async function brandBySlug(slug) {
  const { rows } = await getDatabase().query("SELECT * FROM commerce.brands WHERE slug=$1", [slug]);
  return rows[0] ?? null;
}

export async function searchCatalog(input = {}) {
  const { q = "", category = "", brand = "", available = false, discounted = false, sort = "latest", page = 1, min = null, max = null, size = "", color = "", attributes = {}, minRating = null } = input;
  const guide = input.guide;
  const term = normalizeSearchText(q);
  if (await isDemo()) {
    const results = demoProducts.filter((item) =>
      (!guide || (guide.slugs.includes(item.category) && new RegExp(guide.pattern,"i").test(item.title+" "+item.category))) &&
      sort !== "best-selling" && minRating === null && !size && !color && Object.keys(attributes).length === 0 &&
      (min === null || BigInt(item.price) >= BigInt(min)) && (max === null || BigInt(item.price) <= BigInt(max)) &&
      (!term || normalizeSearchText(`${item.title} ${item.model} ${item.brand}`).includes(term)) &&
      (!category || item.category === category) && (!brand || item.brand_slug === brand) &&
      (!available || item.available) && (!discounted || item.compare_at));
    if (sort === "price-up") results.sort((a, b) => Number(a.price) - Number(b.price));
    if (sort === "price-down") results.sort((a, b) => Number(b.price) - Number(a.price));
    return { products: results.slice((page - 1) * pageSize, page * pageSize), pages: Math.max(1, Math.ceil(results.length / pageSize)), total: results.length, demo: true };
  }
  // Match quick-add choices to the same options as the displayed price.
  const titleMatch = `($1 = '' OR strpos(${normalizedSearchSql("concat_ws(' ', p.title, p.specs->>'model', b.name)")}, $1) > 0)`;
  const variantFilter = `AND (${titleMatch} OR strpos(${normalizedSearchSql("variant.sku")}, $1) > 0)
        AND (NOT $7 OR variant.compare_at_irr IS NOT NULL)
        AND ($8::bigint IS NULL OR variant.price_irr >= $8)
        AND ($9::bigint IS NULL OR variant.price_irr <= $9)
        AND ($10 = '' OR lower(coalesce(variant.attributes->>'سایز', variant.attributes->>'size', '')) = lower($10))
        AND ($11 = '' OR lower(coalesce(variant.attributes->>'رنگ', variant.attributes->>'color', '')) = lower($11))
        AND NOT EXISTS (
          SELECT 1 FROM jsonb_each_text($12::jsonb) facet
          WHERE variant.attributes->>facet.key IS DISTINCT FROM facet.value
        )
        AND (NOT $4 OR (i.on_hand > i.reserved AND NOT variant.preorder))`;
  const sales = sort === "best-selling";
  const popularity = sort === "popular";
  const needsRatings = popularity || minRating !== null;
  const order = popularity ? "ratings.review_count DESC, ratings.average DESC NULLS LAST, p.created_at DESC" : sales ? "sales.quantity DESC, p.created_at DESC" : sort === "price-up" ? "v.price_irr ASC NULLS LAST" :
    sort === "price-down" ? "v.price_irr DESC NULLS LAST" : "p.created_at DESC";
  const { rows: [result] } = await getDatabase().query(`
    WITH RECURSIVE category_tree(id) AS (
      SELECT id FROM commerce.categories WHERE slug = $2
      UNION
      SELECT child.id FROM commerce.categories child JOIN category_tree parent ON child.parent_id = parent.id
    ), filtered AS (
      SELECT ${cardFields(variantFilter)}${popularity ? ", ratings.review_count::int AS review_count, ratings.average::float AS average_rating" : ""},
        row_number() OVER (ORDER BY ${input.availableFirst ? "coalesce(v.in_stock, false) DESC," : ""} ${order}, p.id) AS position
      ${productTables(variantFilter)}
      ${needsRatings ? `LEFT JOIN LATERAL (
        SELECT count(*) AS review_count, avg(f.rating) AS average
        FROM commerce.product_feedback f
        WHERE f.product_id = p.id AND f.kind = 'review' AND f.status = 'published'
      ) ratings ON true` : ""}
      ${sales ? `JOIN LATERAL (
        SELECT sum(oi.quantity) AS quantity
        FROM commerce.variants sv
        JOIN commerce.order_items oi ON oi.variant_id = sv.id
        JOIN commerce.orders o ON o.id = oi.order_id AND o.status = 'paid'
        WHERE sv.product_id = p.id
      ) sales ON sales.quantity > 0` : ""}
      WHERE p.active AND (NOT $14::boolean OR p.source IS DISTINCT FROM 'mrbike-sample')
        ${guide ? "AND c.slug = ANY($15::text[]) AND concat_ws(' ',p.title,c.name,c.slug,p.specs->>'model') ~* $16" : ""}
        AND ($13::int IS NULL${needsRatings ? " OR ratings.average >= $13" : ""})
        AND (${titleMatch} OR v.id IS NOT NULL)
        AND ($2 = '' OR c.id IN (SELECT id FROM category_tree)) AND ($3 = '' OR b.slug = $3)
        AND (v.price_irr IS NOT NULL OR (NOT $4 AND NOT $7 AND $8 IS NULL AND $9 IS NULL AND $10 = '' AND $11 = '' AND $12::jsonb = '{}'::jsonb))
    )
    SELECT (SELECT count(*)::int FROM filtered) AS total,
      COALESCE((SELECT json_agg(items ORDER BY position) FROM (
        SELECT * FROM filtered ORDER BY position LIMIT $5 OFFSET $6
      ) items), '[]'::json) AS products
  `, [term, category, brand, available, pageSize, (page - 1) * pageSize, discounted, min, max, size, color, JSON.stringify(attributes), minRating, Boolean(input.storefrontOnly && !preview), ...(guide ? [guide.slugs, guide.pattern] : [])]);
  return { products: result.products, total: result.total, pages: Math.max(1, Math.ceil(result.total / pageSize)), demo: false };
}

export async function catalogCorrection(input, result) {
  const term = normalizeSearchText(input.q ?? "");
  if (!term || result.total || (input.page ?? 1) !== 1 || !/[\p{L}\p{M}]{3}/u.test(term)) return null;
  const labels = result.demo ? demoProducts.map((item) => `${item.title} ${item.model} ${item.brand}`) :
    (await getDatabase().query(`
      SELECT concat_ws(' ', p.title, p.specs->>'model', b.name) AS label
      FROM commerce.products p LEFT JOIN commerce.brands b ON b.id = p.brand_id
      WHERE p.active
      ORDER BY p.created_at DESC, p.id LIMIT 5000
    `)).rows.map(({ label }) => label);
  const corrected = correctSearchTerm(term, labels);
  if (!corrected) return null;
  const verified = await searchCatalog({ ...input, q: corrected, page: 1 });
  return verified.total > 0 ? corrected : null;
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
    SELECT ${cardFields()}, p.description, p.specs, p.warranty_text, p.return_policy_text, p.seo_data,
      COALESCE((SELECT json_agg(json_build_object('key', storage_key, 'alt', alt_text) ORDER BY position)
                FROM commerce.product_media WHERE product_id = p.id), '[]'::json) AS media,
      COALESCE((SELECT json_agg(json_build_object('id', v.id, 'sku', v.sku, 'attributes', v.attributes,
                'price', v.price_irr::text, 'compare_at', v.compare_at_irr::text,
                'stock', CASE WHEN v.preorder THEN 0 ELSE COALESCE(i.on_hand - i.reserved, 0) END, 'preorder', v.preorder, 'image_key', v.image_key, 'image_alt', v.image_alt) ORDER BY v.price_irr, v.sku)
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

export async function categoryFacetOptions(category, keys) {
  if (!category || !keys.length) return [];
  const { rows } = await getDatabase().query(`
    WITH RECURSIVE tree(id) AS (
      SELECT id FROM commerce.categories WHERE slug=$1
      UNION
      SELECT child.id FROM commerce.categories child JOIN tree ON child.parent_id=tree.id
    )
    SELECT DISTINCT attr.key, attr.value
    FROM commerce.products p
    JOIN tree ON p.category_id=tree.id
    JOIN commerce.variants v ON v.product_id=p.id
    CROSS JOIN LATERAL jsonb_each_text(v.attributes) attr
    WHERE p.active AND v.active AND attr.key=ANY($2::text[])
      AND char_length(attr.value) BETWEEN 1 AND 100
      AND jsonb_typeof(v.attributes->attr.key) IN ('string','number','boolean')
    ORDER BY attr.key, attr.value
  `, [category, keys]);
  return keys.map((key) => ({ key, values: rows.filter((row) => row.key === key).map((row) => row.value) }))
    .filter(({ values }) => values.length);
}

export const recentProductLimit = 6;

export async function featuredProducts() {
  const { rows } = await getDatabase().query(`
    SELECT ${cardFields()}
    ${productTables()}
    WHERE p.active AND p.home_position IS NOT NULL
      AND ($1 OR p.source IS DISTINCT FROM 'mrbike-sample') AND v.price_irr IS NOT NULL
    ORDER BY p.home_position, p.id LIMIT 4
  `, [preview]);
  return rows;
}

export async function productCardsBySlug(slugs) {
  if (!slugs.length) return [];
  if (await isDemo()) return slugs.map((slug) => demoProducts.find((item) => item.slug === slug)).filter(Boolean);
  const { rows } = await getDatabase().query(`
    SELECT ${cardFields()}
    ${productTables()}
    WHERE p.active AND p.slug = ANY($1::text[])
    ORDER BY array_position($1::text[], p.slug)
  `, [slugs]);
  return rows;
}

const bikeCategories = new Set(["mountain-bikes", "city-road", "bikes", "bicycles"]);

function categoryMembership(catalogCategories) {
  const bySlug = new Map(catalogCategories.map((item) => [item.slug, item]));
  return function belongsTo(slug, roots) {
    while (slug) {
      if (roots.has(slug)) return true;
      slug = bySlug.get(slug)?.parent_slug;
    }
    return false;
  }
}

export async function cartComplements(lines) {
  if (!lines.length) return [];
  const catalogCategories = await categories();
  const belongsTo = categoryMembership(catalogCategories);
  const bike = lines.find(({ category }) => belongsTo(category, bikeCategories));
  if (!bike) return [];
  const { complements } = await productRecommendations(bike, catalogCategories);
  const inCart = new Set(lines.map(({ slug }) => slug));
  return complements.filter(({ slug }) => !inCart.has(slug));
}

export async function productRecommendations(product, catalogCategories) {
  const category = catalogCategories.find(({ slug }) => slug === product.category);
  if (!category) return { related: [], complements: [] };
  const belongsTo = categoryMembership(catalogCategories);
  const complementRoots = belongsTo(category.slug, bikeCategories) ? new Set(["accessories"]) : new Set();
  const complementSlugs = catalogCategories.filter(({ slug }) => belongsTo(slug, complementRoots)).map(({ slug }) => slug);
  const complementSet = new Set(complementSlugs);
  const relatedRoots = new Set([category.parent_slug ?? category.slug]);
  const relatedSlugs = catalogCategories.filter(({ slug }) => belongsTo(slug, relatedRoots) && !complementSet.has(slug)).map(({ slug }) => slug);
  if (product.demo) return {
    related: demoProducts.filter((item) => item.slug !== product.slug && relatedSlugs.includes(item.category)).slice(0, 4),
    complements: demoProducts.filter((item) => item.available && complementSet.has(item.category)).slice(0, 4),
  };
  const { rows } = await getDatabase().query(`
    WITH candidates AS (
      SELECT ${cardFields()}, v.in_stock, p.created_at,
        CASE WHEN c.slug = ANY($2::text[]) THEN 'related' ELSE 'complements' END AS section
      ${productTables()}
      WHERE p.active AND p.slug <> $1 AND v.price_irr IS NOT NULL
        AND (c.slug = ANY($2::text[]) OR (c.slug = ANY($3::text[]) AND v.in_stock))
    ), ranked AS (
      SELECT *, row_number() OVER (PARTITION BY section
        ORDER BY (category = $4) DESC, in_stock DESC, created_at DESC, id) AS rank
      FROM candidates
    )
    SELECT * FROM ranked WHERE rank <= 4 ORDER BY rank
  `, [product.slug, relatedSlugs, complementSlugs, category.slug]);
  return {
    related: rows.filter(({ section }) => section === "related"),
    complements: rows.filter(({ section }) => section === "complements"),
  };
}

const routes = {
  mountain: "کوهستان|خاکی|mountain|mtb|trail",
  city: "شهری|شهرى|city|urban|تاشو",
  road: "جاده|کورسی|گراول|road|gravel",
  any: ".",
};

export async function guideProducts(route, max, sort) {
  const groups = await categories({ storefrontOnly:true });
  const roots = new Set(bikeCategories);
  for (const {slug,name} of groups) {
    if (/^دوچرخه(?: |‌|$)/.test(name) || /-bikes$/.test(slug)) roots.add(slug);
  }
  const belongs = categoryMembership(groups);
  const slugs = groups.filter(({slug}) => belongs(slug, roots)).map(c => c.slug);
  const result = await searchCatalog({ storefrontOnly:true, available:true, sort, max,
    guide:{slugs,pattern:routes[route]} });
  return result.products.slice(0,3);
}
