import { searchCatalog } from "@/server/catalog";

export async function GET(request) {
  const q = new URL(request.url).searchParams.get("q")?.replaceAll("\0", "").trim().slice(0, 100) ?? "";
  if (q.length < 2) return Response.json({ products: [] });
  const result = await searchCatalog({ q });
  return Response.json({ products: result.products.slice(0, 5).map(({ slug, title, brand }) => ({ slug, title, brand })) });
}
