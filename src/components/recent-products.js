"use client";

import { useEffect, useState } from "react";
import ProductShelf from "./product-shelf";

const storageKey = "mrbike-recent-products";

export default function RecentProducts({ slug, limit }) {
  const [products, setProducts] = useState([]);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    let previous;
    try {
      const history = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      previous = Array.isArray(history) ? [...new Set(history)]
        .filter((item) => typeof item === "string" && item && item !== slug).slice(0, limit) : [];
      localStorage.setItem(storageKey, JSON.stringify([slug, ...previous].slice(0, limit + 1)));
    } catch { return; }
    if (!previous.length) return;

    const controller = new AbortController();
    const query = new URLSearchParams(previous.map((item) => ["product", item]));
    fetch(`/api/catalog/recent?${query}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : { products: [] })
      .then((result) => { if (!controller.signal.aborted) setProducts(result.products); })
      .catch(() => {});
    return () => controller.abort();
  }, [slug, limit]);

  function clear() {
    try {
      localStorage.removeItem(storageKey);
      setProducts([]);
      setCleared(true);
    } catch {
      // Keep the visible history if the browser prevented deletion.
    }
  }

  return <>
    <ProductShelf id="recent-products-title" title="اخیراً مشاهده‌شده" products={products}>
      <button type="button" className="button account-secondary" onClick={clear}>پاک کردن تاریخچه</button>
    </ProductShelf>
    {cleared && <p className="recent-products-status" role="status" tabIndex={-1}
      ref={(element) => element?.focus()}>تاریخچهٔ بازدید پاک شد.</p>}
  </>;
}
