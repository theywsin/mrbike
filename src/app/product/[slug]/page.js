import "./product.css";
import { routeSlug } from "@/server/route-slug";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { headers } from "next/headers";
import { customerFromHeaders } from "@/server/customer";
import { getDatabase } from "@/server/db";
import { publishedFeedback } from "@/server/feedback";
import ProductFeedback from "@/components/product-feedback";
import { cache } from "react";
import { legacyProduct, productBySlug, categories, productRecommendations, recentProductLimit } from "@/server/catalog";
import ProductShelf from "@/components/product-shelf";
import RecentProducts from "@/components/recent-products";
import { activeGateway, operationsSettings } from "@/server/commerce/operations";
import ProductDetail from "@/components/product-detail";
import MarkdownContent from "@/components/markdown-content";
import { pageMetadata } from "@/server/page-metadata";
import { Icon, PreviewNotice } from "@/components/store-ui";

export const dynamic = "force-dynamic";
const getProduct = cache(productBySlug);
const canonicalOrigin = "https://mrbikebbl.ir";

function productSchema(product, feedback) {
  const url = new URL(`/product/${encodeURIComponent(product.slug)}`, canonicalOrigin).href;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    url,
    ...(product.description && { description: product.description }),
    ...(product.brand && { brand: { "@type": "Brand", name: product.brand } }),
    ...(feedback.count > 0 && { aggregateRating: { "@type": "AggregateRating", ratingValue: Math.round(feedback.average * 10) / 10, reviewCount: feedback.count } }),
    ...(product.media.length && { image: product.media.map(({ key }) => new URL(`/api/media/${key}`, canonicalOrigin).href) }),
    ...(product.variants.length && { offers: product.variants.map((variant) => ({
      "@type": "Offer",
      url,
      sku: variant.sku,
      priceCurrency: "IRR",
      price: variant.price,
      availability: variant.preorder ? "https://schema.org/PreOrder" : variant.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    })) }),
  };
}

export async function generateMetadata({ params }) {
  const { slug: rawSlug } = await params;
  const slug = routeSlug(rawSlug);
  const product = await getProduct(slug);
  if (!product) return { title: "محصول" };
  return {
    ...pageMetadata({ seo: product.seo_data, title: product.title, description: product.description || product.title,
      url: `/product/${encodeURIComponent(product.slug)}`, image: product.media[0]?.key ? "/api/media/" + product.media[0].key : undefined,
      alt: product.media[0]?.alt }),
    ...(product.demo && { robots: { index: false, follow: false } }),
  };
}

export default async function ProductPage({ params, searchParams }) {
  const { slug: rawSlug } = await params;
  const slug = routeSlug(rawSlug);
  const product = await getProduct(slug);
  if (!product) {
    const old = await legacyProduct(`/product/${slug}`, `/product/${encodeURIComponent(slug)}`);
    if (old) permanentRedirect(`/product/${encodeURIComponent(old)}`);
    notFound();
  }
  const requested = (await searchParams).variant;
  const initialVariant = product.variants.find(item => item.id === requested)?.id;
  const catalogCategories = await categories();
  const category = catalogCategories.find((item) => item.slug === product.category);
  const [{ related, complements }, feedback, user] = await Promise.all([
    productRecommendations(product, catalogCategories),
    product.demo ? null : publishedFeedback(product.id),
    product.demo ? null : customerFromHeaders(await headers()),
  ]);
  const settings = product.demo ? null : await operationsSettings();
  const shippingMethods = settings?.enabled && activeGateway(settings) ? settings.methods : [];
  const subscriptions = user ? (await getDatabase().query(`
    SELECT r.variant_id FROM commerce.restock_subscriptions r JOIN commerce.variants v ON v.id=r.variant_id
    WHERE r.user_id=$1 AND v.product_id=$2 AND r.queued_at IS NULL
  `, [user.id, product.id])).rows.map(({ variant_id }) => variant_id) : [];
  const specs = Object.entries(product.specs);
  return (
    <div className="store-container page-shell product-page">
      <nav className="breadcrumbs" aria-label="مسیر صفحه">
        <Link href="/">صفحهٔ اصلی</Link><Icon name="chevron" size={14} /><Link href="/shop">فروشگاه</Link>
        {category && <><Icon name="chevron" size={14} /><Link href={`/shop/${encodeURIComponent(category.slug)}`}>{category.name}</Link></>}
      </nav>
      {product.demo ? <PreviewNotice /> : <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema(product, feedback)).replaceAll("<", "\\u003c") }}
      />}
      <ProductDetail rating={feedback && { average: feedback.average, count: feedback.count }} hasRelated={related.length > 0} initialVariant={initialVariant} key={"detail:" + product.slug + ":" + initialVariant} product={product} shippingMethods={shippingMethods} restockSubscriptions={subscriptions} />
      {product.description && <section className="specs product-description-panel" id="product-description" aria-labelledby="product-description-title">
        <h2 id="product-description-title">توضیحات محصول</h2>
        <MarkdownContent source={product.description} />
      </section>}
      {specs.length > 0 && <section className="specs" id="product-specifications" aria-labelledby="product-spec-title"><h2 id="product-spec-title">مشخصات فنی</h2><dl>{specs.map(([name, value]) => <div key={name}><dt>{name}</dt><dd dir="auto">{typeof value === "object" ? JSON.stringify(value) : String(value)}</dd></div>)}</dl></section>}
      {feedback && <ProductFeedback product={product} feedback={feedback} canSubmit={Boolean(user)} />}
      <ProductShelf id="related-products-title" title="محصولات مرتبط" products={related} />
      <ProductShelf id="complementary-products-title" title="محصولات مکمل" products={complements} />
      <RecentProducts key={"recent:" + product.slug} slug={product.slug} limit={recentProductLimit} />
    </div>
  );
}
