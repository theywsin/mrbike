import DesignCredit from "./design-credit";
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
      <div className="store-container header-inner">
        <Link href="/" className="store-logo" aria-label="مستر بایک، صفحهٔ اصلی">
          {settings.mobile_key && <Image className="store-logo-mobile" src={"/api/media/" + settings.mobile_key} alt={settings.mobile_alt || "مستربایک"} width={260} height={90} />}
          <Image className={settings.mobile_key ? "store-logo-desktop" : undefined} src={settings.image_key ? "/api/media/" + settings.image_key : "/mr-bike.png"} alt={settings.image_alt || "MR BIKE"} width={864} height={289} priority />
        </Link>
        <StoreNavigation />
      </div>
    </header>
  );
}

export function Footer({ settings }) {
  return (
    <footer className="store-footer">
      <div className="store-container footer-inner">
        <div>
          <Link href="/" className="store-logo footer-logo" aria-label="صفحهٔ اصلی مستر بایک">
            <Image src={settings.image_key ? "/api/media/" + settings.image_key : "/mr-bike.png"} alt={settings.image_alt || "MR BIKE"} width={864} height={289} />
          </Link>
          {settings.footerText && <p>{settings.footerText}</p>}
          {settings.contactPhone && <p><a dir="ltr" href={"tel:" + settings.contactPhone.replace(/[^+\d]/g, "")}>{settings.contactPhone}</a></p>}
          {settings.contactEmail && <p><a dir="ltr" href={"mailto:" + encodeURIComponent(settings.contactEmail).replace("%40", "@")}>{settings.contactEmail}</a></p>}
          <p><DesignCredit /></p>
          {settings.sealHref && <a href={settings.sealHref} target="_blank" rel="noopener noreferrer">
            {settings.seal_key ? <Image src={"/api/media/" + settings.seal_key} alt={settings.seal_alt || "نماد اعتماد الکترونیکی"} width={90} height={90} /> : "استعلام اینماد"}
          </a>}
        </div>
        {settings.footerLinks.length > 0 && <nav aria-label="پیوندهای پایین صفحه">
          {settings.footerLinks.map(({ label, href }, i) => <Link key={href + ":" + i} href={href}>{label}</Link>)}
        </nav>}
        {settings.socialLinks.length > 0 && <nav aria-label="شبکه‌های اجتماعی">
          {settings.socialLinks.map(({ label, href }, i) => <a key={href + ":" + i} href={href}>{label}</a>)}
        </nav>}
      </div>
    </footer>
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

export function ProductCard({ product }) {
  const href = `/product/${encodeURIComponent(product.slug)}`;
  const canBuy = product.available && product.cart_variants?.length > 0;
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
            <strong><Price rial={product.price} /></strong>
            {product.compare_at && <del><Price rial={product.compare_at} /></del>}
          </div>
        </div>
        {!canBuy && <span className="product-card-action">مشاهدهٔ محصول <Icon name="arrow" size={16} /></span>}
      </Link>
      {canBuy && <CardCartButton variants={product.cart_variants} />}
    </article>
  );
}

export function PreviewNotice() {
  return <p className="preview-notice">پیش‌نمایش با محصولات آزمایشی</p>;
}
