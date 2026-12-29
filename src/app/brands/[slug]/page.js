import { routeSlug } from "@/server/route-slug";
import { cache } from "react";
import { notFound } from "next/navigation";
import { brandBySlug } from "@/server/catalog";
import { CatalogView } from "@/components/catalog-view";
import { pageMetadata } from "@/server/page-metadata";

export const dynamic = "force-dynamic";
const getBrand = cache(brandBySlug);

export async function generateMetadata({ params }) {
  const brand = await getBrand(routeSlug((await params).slug));
  if (!brand) return {};
  const title = brand.seo_title || brand.name;
  const description = brand.seo_description || brand.description;
  const url = "/brands/" + encodeURIComponent(brand.slug);
  return pageMetadata({ seo: brand.seo_data, title, description, url,
    image: brand.image_key ? "/api/media/" + brand.image_key : undefined, alt: brand.image_alt || brand.name });
}

export default async function BrandPage({ params, searchParams }) {
  const brand = await getBrand(routeSlug((await params).slug));
  if (!brand) notFound();
  return <CatalogView routeBrand={brand} searchParams={searchParams} />;
}
