"use client";

import { Price } from "@/components/store-price";

import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { number } from "./store-format";
import { AddToCart } from "./checkout-client";
import { ProductArt } from "./store-ui";
import ProductPurchaseInfo from "./product-purchase-info";
import ProductActions from "./product-actions";
import VariantSelector from "./variant-selector";
import RestockButton from "./restock-button";
import { Icon } from "./store-icon";

export default function ProductDetail({ product, rating, initialVariant, shippingMethods, hasRelated, restockSubscriptions = [] }) {
  const [variantId, setVariantId] = useState(initialVariant ?? product.variants.find(({ stock }) => stock > 0)?.id ?? product.variants[0]?.id);
  const [mediaIndex, setMediaIndex] = useState(0);
  const dialog = useRef(null);
  const touch = useRef(null);
  const [zoom, setZoom] = useState(false);
  const selected = product.variants.find(({ id }) => id === variantId);
  const gallery = selected?.image_key
    ? [{ key: selected.image_key, alt: selected.image_alt }, ...product.media.filter(({ key }) => key !== selected.image_key)]
    : product.media;
  const image = gallery[mediaIndex];
  const count = gallery.length;
  function chooseVariant(id) {
    setVariantId(id);
    setMediaIndex(0);
  }
  const available = selected?.stock > 0;
  const originalPrice = BigInt(selected?.compare_at ?? 0);
  const price = BigInt(selected?.price ?? 0);
  const discount = originalPrice > price ? ((originalPrice - price) * 100n + originalPrice / 2n) / originalPrice : 0n;
  const alt = image?.alt || product.title;
  const move = (offset) => setMediaIndex((index) => (index + offset + count) % count);
  const swipe = count > 1 ? {
    onTouchStart(event) {
      touch.current = event.touches.length === 1 ? event.touches[0] : null;
    },
    onTouchEnd(event) {
      const start = touch.current;
      touch.current = null;
      if (!start) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.clientX;
      if (Math.abs(dx) > Math.max(42, Math.abs(end.clientY - start.clientY) * 1.5)) move(dx > 0 ? 1 : -1);
    },
  } : {};
  const controls = count > 1 && <div className="detail-gallery-controls">
    <button className="icon-button" type="button" onClick={() => move(-1)} aria-label="تصویر قبلی">›</button>
    <output aria-live="polite">{number(mediaIndex + 1)} از {number(count)}</output>
    <button className="icon-button" type="button" onClick={() => move(1)} aria-label="تصویر بعدی">‹</button>
  </div>;

  return <div className="detail-grid">
    <section className="detail-gallery" aria-label="گالری محصول">
      <div className="detail-stage" {...swipe}>
      {available && discount > 0n && <span className="detail-discount">{number(discount)}٪ تخفیف</span>}
      {image ? <button className="detail-image-trigger" type="button" aria-label="بزرگ‌نمایی تصویر محصول" onClick={() => { dialog.current.showModal(); setZoom(true); }}>
        <ProductArt image={image.key} alt={alt} detailed />
        <span className="detail-zoom"><Icon name="expand" size={18} /></span>
      </button> : <ProductArt art={product.art} alt={alt} detailed />}
      {controls}
      </div>
      {count > 1 && <div className="detail-thumbnails" aria-label="انتخاب تصویر">
        {gallery.map((entry, index) => <button key={`${entry.key}-${index}`} type="button"
          aria-label={`تصویر ${number(index + 1)}`} aria-pressed={index === mediaIndex} onClick={() => setMediaIndex(index)}>
          <Image src={`/api/media/${entry.key}`} alt="" width={76} height={64} />
        </button>)}
      </div>}
      <ProductActions slug={product.slug} title={product.title} />
      {image && <dialog ref={dialog} className="detail-lightbox" aria-label="تصویر بزرگ محصول"
        onKeyDown={event => {
          if (count > 1 && ["ArrowRight", "ArrowLeft"].includes(event.key)) {
            event.preventDefault();
            move(event.key === "ArrowLeft" ? 1 : -1);
          }
        }}
        onClose={() => setZoom(false)} onClick={(event) => { if (event.target === event.currentTarget) dialog.current.close(); }}>
        <div className="detail-lightbox-content" {...swipe}>
          <button type="button" className="icon-button detail-lightbox-close" aria-label="بستن تصویر" onClick={() => dialog.current.close()}>×</button>
          {zoom && <ProductArt image={image.key} alt={alt} detailed sizes="(max-width: 980px) 90vw, 900px" />}
          {controls}
        </div>
      </dialog>}
    </section>

    <section className="detail-summary" aria-labelledby="product-title">
      <div className="detail-meta">
        {product.brand && <span className="detail-brand">{product.brand}</span>}
        {product.model && <bdi dir="ltr" className="product-model">{product.model}</bdi>}
        {rating && <a href="#product-feedback">
          {rating.count > 0 ? <><span aria-hidden="true">★</span> {number(Math.round(rating.average * 10) / 10)} · {number(rating.count)} دیدگاه</> : "دیدگاه‌ها و پرسش‌ها"}
        </a>}
      </div>
      <h1 className="page-title" id="product-title">{product.title}</h1>
      <div className="detail-state" aria-live="polite">
        <div className="detail-stock-row">
          <span className={available ? "in-stock" : "out-of-stock"}>{selected?.preorder ? "پیش‌فروش" : available ? "موجود در انبار" : "ناموجود"}</span>
          {selected?.sku && <span className="product-sku">کد کالا <bdi>{selected.sku}</bdi></span>}
        </div>
        <div className="product-prices">
          <strong><Price rial={selected?.price} /></strong>
          {originalPrice > price && <del><Price rial={originalPrice} /></del>}
        </div>
      </div>
      <VariantSelector variants={product.variants} selected={selected} onSelect={chooseVariant} />
      <div className="detail-purchase">
        {!product.demo && available && <AddToCart key={selected.id} variantId={selected.id} price={price} stock={selected.stock} />}
        {!product.demo && !available && selected && <RestockButton slug={product.slug} key={selected.id} variantId={selected.id}
          initialSubscribed={restockSubscriptions.includes(selected.id)} />}
        {!product.demo && !available && <Link className="button account-secondary alternatives-link"
          href={hasRelated ? "#related-products-title" : product.category ? `/shop/${encodeURIComponent(product.category)}` : "/shop"}>
          {hasRelated ? "دیدن محصولات مرتبط" : "بررسی گزینه‌های دیگر"} <Icon name="arrow" size={18} />
        </Link>}
      </div>
      {(product.description || Object.keys(product.specs).length > 0) && <nav aria-label="جزئیات محصول" className="detail-jumps">
        {Object.keys(product.specs).length > 0 && <a href="#product-specifications">مشخصات فنی <Icon name="arrow" size={16} /></a>}
        {product.description && <a href="#product-description">توضیحات محصول <Icon name="arrow" size={16} /></a>}
      </nav>}
      <ProductPurchaseInfo warranty={product.warranty_text} returns={product.return_policy_text}
        available={available} shippingMethods={shippingMethods} />
    </section>
  </div>;
}
