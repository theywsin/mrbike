import { catalogCorrection, searchCatalog } from "@/server/catalog";
import { normalizeSearchText } from "@/server/search-normalization.mjs";

export async function GET(request) {
  const q = new URL(request.url).searchParams.get("q")?.replaceAll("\0", "").trim().slice(0, 100) ?? "";
  if (normalizeSearchText(q).length < 2) return Response.json({ products: [] });
  const result = await searchCatalog({ q, availableFirst: true, storefrontOnly: true });
  const correction = await catalogCorrection({ q }, result);
  return Response.json({ ...(correction && { correction }), products: result.products.slice(0, 5).map(({ slug, title, brand, price, available }) => ({ slug, title, brand, price, available })) });
}
