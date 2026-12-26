import Image from "next/image";
import Link from "next/link";
import { number, priceDisplay } from "./store-format";

import StoreNavigation from "./store-navigation";
import { Icon } from "./store-icon";
export { Icon };

export function Header() {
  return (
    <header className="store-header">
      <div className="store-container header-inner">
        <Link href="/" className="store-logo" aria-label="مستر بایک، صفحهٔ اصلی">
          <Image src="/mr-bike.png" alt="MR BIKE" width={864} height={289} priority />
        </Link>
        <StoreNavigation />
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="store-footer">
      <div className="store-container footer-inner">
        <div>
          <Link href="/" className="store-logo footer-logo" aria-label="صفحهٔ اصلی مستر بایک">
            <Image src="/mr-bike.png" alt="MR BIKE" width={864} height={289} />
          </Link>
          <p>دوچرخه، قطعات و تجهیزات دوچرخه‌سواری</p>
        </div>
        <nav aria-label="پیوندهای پایین صفحه">
          <strong>دسترسی سریع</strong>
          <Link href="/shop">فروشگاه</Link>
          <Link href="/#categories">دسته‌بندی‌ها</Link>
          <Link href="/#journal">مجله و آموزش</Link>
        </nav>
        <nav aria-label="خدمات مشتریان">
          <strong>خدمات مشتریان</strong>
          <Link href="/guide">راهنمای خرید</Link>
          <Link href="/account/orders">پیگیری سفارش</Link>
          <Link href="/account">حساب کاربری</Link>
        </nav>
      </div>
    </footer>
  );
}

export function ProductArt({ art, image, alt = "", detailed = false }) {
  return (
    <div className={`product-art${detailed ? " product-art-large" : ""}`}>
      {image ? (
        <Image src={`/api/media/${image}`} alt={alt} fill unoptimized sizes="(max-width: 700px) 90vw, 45vw" />
      ) : art ? (
        <span className={`catalog-art art-${art}`} aria-hidden="true" />
      ) : (
        <span className="art-placeholder"><Icon name="bike" size={48} /></span>
      )}
    </div>
  );
}

const formatRating = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 });

export function ProductCard({ product }) {
  const href = `/product/${encodeURIComponent(product.slug)}`;
  return (
    <article className="product-card">
      <Link href={href} className="product-card-link">
        <ProductArt art={product.art} image={product.image} alt="" />
        {!product.available && <span className="stock-tag">ناموجود</span>}
        <div className="product-body">
          <h3>{product.title}</h3>
          {product.model && <bdi dir="ltr" className="product-model">{product.model}</bdi>}
          {product.review_count > 0 && <p className="product-rating">
            <span aria-hidden="true">★</span> {formatRating.format(product.average_rating)} از ۵ · {number(product.review_count)} دیدگاه
          </p>}
          <div className="product-prices">
            <strong>{priceDisplay(product.price)}</strong>
            {product.compare_at && <del>{priceDisplay(product.compare_at)}</del>}
          </div>
        </div>
        <span className="product-card-action">مشاهده محصول <Icon name="arrow" size={16} /></span>
      </Link>
    </article>
  );
}

export function PreviewNotice() {
  return <p className="preview-notice">پیش‌نمایش با محصولات آزمایشی</p>;
}
