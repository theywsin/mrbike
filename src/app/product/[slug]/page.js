import "./product.css";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { headers } from "next/headers";
import { customerFromHeaders } from "@/server/customer";
import { publishedFeedback } from "@/server/feedback";
import ProductFeedback from "@/components/product-feedback";
import { cache } from "react";
import { legacyProduct, productBySlug, categories, productRecommendations, recentProductLimit } from "@/server/catalog";
import ProductShelf from "@/components/product-shelf";
import RecentProducts from "@/components/recent-products";
import { shippingOptions } from "@/server/commerce/checkout";
import { sandboxEnabled } from "@/server/commerce/payment";
import ProductDetail from "@/components/product-detail";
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
      availability: variant.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    })) }),
  };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: "محصول" };
  return {
    title: product.title, description: product.description || product.title,
    alternates: { canonical: `/product/${encodeURIComponent(slug)}` },
    ...(product.demo && { robots: { index: false, follow: false } }),
  };
}

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) {
    const old = await legacyProduct(`/product/${slug}`, `/product/${encodeURIComponent(slug)}`);
    if (old) permanentRedirect(`/product/${encodeURIComponent(old)}`);
    notFound();
  }
  const catalogCategories = await categories();
  const category = catalogCategories.find((item) => item.slug === product.category);
  const [{ related, complements }, feedback, user] = await Promise.all([
    productRecommendations(product, catalogCategories),
    product.demo ? null : publishedFeedback(product.id),
    product.demo ? null : customerFromHeaders(await headers()),
  ]);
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
      <ProductDetail hasRelated={related.length > 0} key={product.slug} product={product} shippingMethods={!product.demo && sandboxEnabled() ? shippingOptions : []} />
      {specs.length > 0 && <section className="specs" id="product-specifications" aria-labelledby="product-spec-title"><h2 id="product-spec-title">مشخصات فنی</h2><dl>{specs.map(([name, value]) => <div key={name}><dt>{name}</dt><dd dir="auto">{typeof value === "object" ? JSON.stringify(value) : String(value)}</dd></div>)}</dl></section>}
      {feedback && <ProductFeedback product={product} feedback={feedback} canSubmit={Boolean(user)} />}
      <ProductShelf id="related-products-title" title="محصولات مرتبط" products={related} />
      <ProductShelf id="complementary-products-title" title="محصولات مکمل" products={complements} />
      <RecentProducts key={product.slug} slug={product.slug} limit={recentProductLimit} />
    </div>
  );
}
