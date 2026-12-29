import { routeSlug } from "@/server/route-slug";
import { cache, Suspense } from "react";
import Loading from "@/components/store-loading";
import { notFound, permanentRedirect } from "next/navigation";
import { CatalogView } from "@/components/catalog-view";
import { categories, legacyProduct } from "@/server/catalog";
import { pageMetadata } from "@/server/page-metadata";

export const dynamic = "force-dynamic";

const findCategory = cache(async (slug) => {
  const items = await categories();
  const decoded = routeSlug(slug);
  return items.find((item) => item.slug === decoded);
});
const categoryPath = (slug) => `/shop/${encodeURIComponent(slug)}`;

export async function generateMetadata({ params }) {
  const { category } = await params;
  const item = await findCategory(category);
  if (!item) return { title: "دسته‌بندی" };
  const title = item.seo_title || item.name;
  const description = item.seo_description || item.description?.slice(0, 180) || `مشاهده و مقایسهٔ محصولات دستهٔ ${item.name} در مستربایک.`;
  const url = categoryPath(item.slug);
  return pageMetadata({ seo: item.seo_data, title, description, url, type: "website",
    image: item.image_key ? "/api/media/" + item.image_key : undefined, alt: item.image_alt || item.name });
}

export default async function CategoryPage({ params, searchParams }) {
  const { category } = await params;
  const item = await findCategory(category);
  if (!item) {
    const decoded = routeSlug(category);
    const old = await legacyProduct(`/shop/${decoded}`, categoryPath(decoded));
    if (old) permanentRedirect(`/product/${encodeURIComponent(old)}`);
    notFound();
  }
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [["صفحهٔ اصلی", "/"], ["فروشگاه", "/shop"], [item.name, categoryPath(item.slug)]]
      .map(([name, path], index) => ({
        "@type": "ListItem", position: index + 1, name, item: new URL(path, "https://mrbikebbl.ir").href,
      })),
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replaceAll("<", "\\u003c") }} />
    <Suspense fallback={<Loading />}><CatalogView routeCategory={item} searchParams={searchParams} /></Suspense>
  </>;
}
