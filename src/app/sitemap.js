import { getDatabase } from "@/server/db";

export const dynamic = "force-dynamic";
const origin = "https://mrbikebbl.ir";

export default async function sitemap() {
  const db = getDatabase();
  const [{ rows: products }, { rows: categories }] = await Promise.all([
    db.query("SELECT slug FROM commerce.products WHERE active ORDER BY slug"),
    db.query("SELECT slug FROM commerce.categories ORDER BY slug"),
  ]);
  return [
    ...["/", "/shop", "/guide"].map((path) => ({ url: origin + path })),
    ...categories.map(({ slug }) => ({ url: origin + "/shop/" + encodeURIComponent(slug) })),
    ...products.map(({ slug }) => ({ url: origin + "/product/" + encodeURIComponent(slug) })),
  ];
}
