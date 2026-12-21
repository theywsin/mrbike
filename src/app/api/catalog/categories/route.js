import { categories } from "@/server/catalog";

export async function GET() {
  return Response.json({ categories: (await categories()).map(({ slug, name, parent_slug }) => ({ slug, name, parent_slug })) });
}
