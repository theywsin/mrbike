import { productCardsBySlug, recentProductLimit } from "@/server/catalog";

export async function GET(request) {
  const slugs = [...new Set(new URL(request.url).searchParams.getAll("product"))]
    .filter((slug) => slug && slug.length <= 255 && !slug.includes("\0"))
    .slice(0, recentProductLimit);
  return Response.json({ products: await productCardsBySlug(slugs) });
}
