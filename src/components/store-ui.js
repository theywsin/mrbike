import { Price } from "@/components/store-price";
import Image from "next/image";
import Link from "next/link";
import { number } from "./store-format";

import StoreNavigation from "./store-navigation";
import { Icon } from "./store-icon";
import { CardCartButton } from "./cart-interaction";
export { Icon };

export function Header({ settings }) {
  return (
    <header className="store-header">
      <svg width="0" height="0" aria-hidden="true" style={{position:"absolute"}}>
        <defs>
          <filter id="light-wordmark" colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values="0 0 0 0 1  -1 1 0 0 1  -1 0 1 0 1  0 0 0 1 0" />
          </filter>
        </defs>
      </svg>
      <div className="store-container header-inner">
        <Link href="/" className="store-logo" aria-label="مستر بایک، صفحهٔ اصلی">
          {settings.mobile_key && <Image className="store-logo-mobile" src={"/api/media/" + settings.mobile_key} alt={settings.mobile_alt || "مستربایک"} width={260} height={90} />}
          <Image className={settings.mobile_key ? "store-logo-desktop" : undefined} src={settings.image_key ? "/api/media/" + settings.image_key : "/mrbike-wordmark.png"} alt={settings.image_alt || "MR BIKE"} width={864} height={289} priority />
        </Link>
        <StoreNavigation showCategories={!settings.hidden.includes("categories")} />
      </div>
    </header>
  );
}

export function ProductArt({ art, image, alt = "", detailed = false, sizes }) {
  return (
    <div className={`product-art${detailed ? " product-art-large" : ""}`}>
      {image ? (
        <Image src={`/api/media/${image}`} alt={alt} fill sizes={sizes ?? (detailed ? "(max-width: 767px) 90vw, 50vw" : "(max-width: 700px) 45vw, 25vw")} />
      ) : art ? (
        <span className={`catalog-art art-${art}`} aria-hidden="true" />
      ) : (
        <span className="art-placeholder"><Icon name="bike" size={48} /></span>
      )}
    </div>
  );
}

const formatRating = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 });

export function ProductCard({ product, matchVariant = false }) {
  const variant = matchVariant && product.variant_id ? "?variant=" + product.variant_id : "";
  const href = `/product/${encodeURIComponent(product.slug)}` + variant;
  const canBuy = product.available && product.cart_variants?.length > 0;
  return (
    <article className="product-card">
      <Link href={href} className="product-card-link">
        <ProductArt art={product.art} image={product.image} alt="" />
        {product.available && Number(product.compare_at) > Number(product.price) && <span className="sale-saving">{number(Math.round(100 * (1 - product.price / product.compare_at)))}٪ تخفیف</span>}
        {!product.available && <span className="stock-tag">ناموجود</span>}
        <div className="product-body">
          <h3>{product.title}</h3>
          {product.model && <bdi dir="ltr" className="product-model">{product.model}</bdi>}
          {product.review_count > 0 && <p className="product-rating">
            <span aria-hidden="true">★</span> {formatRating.format(product.average_rating)} از ۵ · {number(product.review_count)} دیدگاه
          </p>}
          <div className="product-prices">
            <strong><Price rial={product.price} /></strong>
            {product.compare_at && <del><Price rial={product.compare_at} /></del>}
          </div>
        </div>
        {!canBuy && <span className="product-card-action">مشاهدهٔ محصول <Icon name="arrow" size={16} /></span>}
      </Link>
      {canBuy && <CardCartButton key={product.cart_variants.map(item => item.id).join(",")} variants={product.cart_variants} />}
    </article>
  );
}

export function PreviewNotice() {
  return <p className="preview-notice">پیش‌نمایش با محصولات آزمایشی</p>;
}
