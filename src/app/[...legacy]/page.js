import { routeSlug } from "@/server/route-slug";
import { notFound, permanentRedirect } from "next/navigation";
import { legacyProduct } from "@/server/catalog";

export default async function LegacyPage({ params }) {
  const legacy = (await params).legacy.map(routeSlug);
  const slug = await legacyProduct(`/${legacy.join("/")}`, `/${legacy.map(encodeURIComponent).join("/")}`);
  if (!slug) notFound();
  permanentRedirect(`/product/${encodeURIComponent(slug)}`);
}
