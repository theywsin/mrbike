import { Suspense } from "react";
import Loading from "@/components/store-loading";
import { notFound, permanentRedirect } from "next/navigation";
import { CatalogView } from "@/components/catalog-view";
import { categories, legacyProduct } from "@/server/catalog";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { category } = await params;
  const item = (await categories()).find(({ slug }) => slug === category);
  if (!item) return { title: "دسته‌بندی" };
  return { title: item.name, ...(item.description && { description: item.description }), alternates: { canonical: `/shop/${encodeURIComponent(item.slug)}` } };
}

export default async function CategoryPage({ params, searchParams }) {
  const { category } = await params;
  const item = (await categories()).find(({ slug }) => slug === category);
  if (!item) {
    const old = await legacyProduct(`/shop/${category}`, `/shop/${encodeURIComponent(category)}`);
    if (old) permanentRedirect(`/product/${encodeURIComponent(old)}`);
    notFound();
  }
  return <Suspense fallback={<Loading />}><CatalogView routeCategory={item} searchParams={searchParams} /></Suspense>;
}
