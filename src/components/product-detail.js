"use client";

import { useState } from "react";
import { priceDisplay, number } from "./store-format";
import { AddToCart } from "./checkout-client";
import { ProductArt } from "./store-ui";

const label = (variant) => Object.entries(variant.attributes).map(([key, value]) => `${key} ${String(value)}`).join("، ") || variant.sku;

export default function ProductDetail({ product }) {
  const [variantId, setVariantId] = useState(product.variants.find(({ stock }) => stock > 0)?.id ?? product.variants[0]?.id);
  const [mediaIndex, setMediaIndex] = useState(0);
  const selected = product.variants.find(({ id }) => id === variantId);
  const image = product.media[mediaIndex];
  return (
    <div className="detail-grid">
      <div>
        <ProductArt image={image?.key} art={product.art} alt={image?.alt || product.title} detailed />
        {product.media.length > 1 && <div className="gallery-buttons" aria-label="تصاویر محصول">
          {product.media.map((entry, index) => <button key={index} type="button" aria-label={entry.alt || `تصویر ${number(index + 1)}`} aria-pressed={index === mediaIndex} onClick={() => setMediaIndex(index)}>{number(index + 1)}</button>)}
        </div>}
      </div>
      <div className="detail-summary">
        <h1 className="page-title">{product.title}</h1>
        {product.model && <bdi dir="ltr" className="product-model">{product.model}</bdi>}
        {product.description && <p className="detail-description">{product.description}</p>}
        {product.variants.length > 1 && <label className="variant-field">گزینهٔ محصول
          <select value={variantId} onChange={(event) => setVariantId(event.target.value)}>
            {product.variants.map((variant) => <option value={variant.id} key={variant.id}>{label(variant)}</option>)}
          </select>
        </label>}
        <div className="detail-state" aria-live="polite">
          {selected?.sku && <div className="product-sku">کد کالا <bdi dir="ltr">{selected.sku}</bdi></div>}
          <div className="product-prices">
            <strong>{priceDisplay(selected?.price)}</strong>
            {selected?.compare_at && <del>{priceDisplay(selected.compare_at)}</del>}
          </div>
          <p className={selected?.stock > 0 ? "in-stock" : "out-of-stock"}>{selected?.stock > 0 ? "موجود" : "ناموجود"}</p>
        </div>
        {!product.demo && selected && <AddToCart key={selected.id} variantId={selected.id} available={selected.stock > 0} />}
      </div>
    </div>
  );
}
