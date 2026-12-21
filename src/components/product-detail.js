"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { priceDisplay, number } from "./store-format";
import { AddToCart } from "./checkout-client";
import { ProductArt } from "./store-ui";
import { Icon } from "./store-icon";

const variantLabel = (variant) => Object.entries(variant.attributes)
  .map(([key, value]) => `${key} ${String(value)}`).join("، ") || variant.sku;

export default function ProductDetail({ product }) {
  const [variantId, setVariantId] = useState(product.variants.find(({ stock }) => stock > 0)?.id ?? product.variants[0]?.id);
  const [mediaIndex, setMediaIndex] = useState(0);
  const dialog = useRef(null);
  const selected = product.variants.find(({ id }) => id === variantId);
  const image = product.media[mediaIndex];
  const count = product.media.length;
  const available = selected?.stock > 0;
  const alt = image?.alt || product.title;
  const move = (offset) => setMediaIndex((index) => (index + offset + count) % count);
  const controls = count > 1 && <div className="detail-gallery-controls">
    <button className="icon-button" type="button" onClick={() => move(-1)} aria-label="تصویر قبلی">›</button>
    <output aria-live="polite">{number(mediaIndex + 1)} از {number(count)}</output>
    <button className="icon-button" type="button" onClick={() => move(1)} aria-label="تصویر بعدی">‹</button>
  </div>;

  return <div className="detail-grid">
    <section className="detail-gallery" aria-label="گالری محصول">
      {image ? <button className="detail-image-trigger" type="button" aria-label="بزرگ‌نمایی تصویر محصول" onClick={() => dialog.current.showModal()}>
        <ProductArt image={image.key} alt={alt} detailed />
        <span className="detail-zoom"><Icon name="search" size={18} /></span>
      </button> : <ProductArt art={product.art} alt={alt} detailed />}
      {controls}
      {count > 1 && <div className="detail-thumbnails" aria-label="انتخاب تصویر">
        {product.media.map((entry, index) => <button key={`${entry.key}-${index}`} type="button"
          aria-label={`تصویر ${number(index + 1)}`} aria-pressed={index === mediaIndex} onClick={() => setMediaIndex(index)}>
          <Image src={`/api/media/${entry.key}`} alt="" width={76} height={64} unoptimized />
        </button>)}
      </div>}
      {image && <dialog ref={dialog} className="detail-lightbox" aria-label="تصویر بزرگ محصول"
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current.close(); }}>
        <div className="detail-lightbox-content">
          <button type="button" className="icon-button detail-lightbox-close" aria-label="بستن تصویر" onClick={() => dialog.current.close()}>×</button>
          <ProductArt image={image.key} alt={alt} detailed />
          {controls}
        </div>
      </dialog>}
    </section>

    <section className="detail-summary" aria-labelledby="product-title">
      {product.brand && <p className="detail-brand">{product.brand}</p>}
      <h1 className="page-title" id="product-title">{product.title}</h1>
      {product.model && <bdi dir="ltr" className="product-model">{product.model}</bdi>}
      {product.description && <p className="detail-description">{product.description}</p>}
      {Object.keys(product.specs).length > 0 && <a className="detail-spec-link" href="#product-specifications">مشاهدهٔ مشخصات فنی <Icon name="arrow" size={16} /></a>}
      {product.variants.length > 0 && <fieldset className="detail-variants">
        <legend>انتخاب سایز یا گزینهٔ محصول</legend>
        <div>{product.variants.map((variant) => <label key={variant.id} data-unavailable={variant.stock <= 0}>
          <input type="radio" name="product-variant" value={variant.id} checked={variant.id === variantId} onChange={() => setVariantId(variant.id)} />
          <span>{variantLabel(variant)}{variant.stock <= 0 && <small>ناموجود</small>}</span>
        </label>)}</div>
      </fieldset>}
      <div className="detail-purchase">
        <div className="detail-state" aria-live="polite">
          <div className="detail-stock-row">
            <span className={available ? "in-stock" : "out-of-stock"}>{available ? "موجود" : "ناموجود"}</span>
            {selected?.sku && <span className="product-sku">کد کالا <bdi>{selected.sku}</bdi></span>}
          </div>
          <div className="product-prices">
            <strong>{priceDisplay(selected?.price)}</strong>
            {selected?.compare_at && <del>{priceDisplay(selected.compare_at)}</del>}
          </div>
        </div>
        {!product.demo && selected && <AddToCart key={selected.id} variantId={selected.id} available={available} />}
      </div>
    </section>
  </div>;
}
