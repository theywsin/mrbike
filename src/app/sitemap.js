import { getDatabase } from "@/server/db";

export const dynamic = "force-dynamic";
const origin = "https://mrbikebbl.ir";

export default async function sitemap() {
  const db = getDatabase();
  const [{ rows: products }, { rows: categories }, { rows: brands }, { rows: articles }] = await Promise.all([
    db.query("SELECT slug FROM commerce.products WHERE active ORDER BY slug"),
    db.query("SELECT slug FROM commerce.categories ORDER BY slug"),
    db.query("SELECT slug FROM commerce.brands ORDER BY slug"),
    db.query("SELECT slug FROM commerce.blog_articles WHERE published_at <= now() ORDER BY slug"),
  ]);
  return [
    ...["/", "/shop", "/guide", "/about", "/contact", "/blog", "/ride"].map((path) => ({ url: origin + path })),
    ...categories.map(({ slug }) => ({ url: origin + "/shop/" + encodeURIComponent(slug) })),
    ...brands.map(({ slug }) => ({ url: origin + "/brands/" + encodeURIComponent(slug) })),
    ...articles.map(({ slug }) => ({ url: origin + "/blog/" + encodeURIComponent(slug) })),
    ...products.map(({ slug }) => ({ url: origin + "/product/" + encodeURIComponent(slug) })),
  ];
}
