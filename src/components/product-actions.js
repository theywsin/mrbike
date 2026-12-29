"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Icon } from "./store-icon";

const storageKey = "mrbike-product-lists";
const empty = '{"favorites":[],"compare":[]}';
const limits = { favorites: 30, compare: 3 };

function snapshot() {
  try { return localStorage.getItem(storageKey) ?? empty; }
  catch { return empty; }
}

function subscribe(listener) {
  window.addEventListener("storage", listener);
  window.addEventListener(storageKey, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(storageKey, listener);
  };
}

function readLists(value) {
  try {
    const lists = JSON.parse(value);
    return Object.fromEntries(Object.entries(limits).map(([key, max]) => [
      key,
      Array.isArray(lists[key]) ? lists[key].filter((slug) => typeof slug === "string").slice(0, max) : [],
    ]));
  } catch { return JSON.parse(empty); }
}

function productListHref(list, slugs) {
  const query = new URLSearchParams(slugs.map((slug) => ["product", slug]));
  return `/${list}?${query}`;
}

export default function ProductActions({ slug, title }) {
  const lists = readLists(useSyncExternalStore(subscribe, snapshot, () => empty));
  const [message, setMessage] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const dialog = useRef(null);

  function toggle(list) {
    const current = readLists(snapshot());
    const selected = current[list].includes(slug);
    if (!selected && current[list].length >= limits[list]) {
      setMessage(list === "compare" ? "حداکثر سه محصول قابل مقایسه است. ابتدا یکی را حذف کنید." : "فهرست علاقه‌مندی پر است.");
      return;
    }
    current[list] = selected ? current[list].filter((item) => item !== slug) : [...current[list], slug];
    try {
      localStorage.setItem(storageKey, JSON.stringify(current));
      window.dispatchEvent(new Event(storageKey));
      setMessage(selected ? "محصول از فهرست حذف شد." : "محصول به فهرست اضافه شد.");
    } catch { setMessage("ذخیرهٔ فهرست در این مرورگر ممکن نیست."); }
  }

  async function share() {
    const url = new URL(`/product/${encodeURIComponent(slug)}`, location.origin).href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        setMessage("پیوند محصول کپی شد.");
      }
    } catch (error) {
      if (error.name === "AbortError") return;
      setShareUrl(url);
      dialog.current.showModal();
    }
  }

  return <div className="product-actions">
    <div className="product-action-buttons">
      <button type="button" className="button account-secondary" onClick={share}><Icon name="share" size={17} />اشتراک‌گذاری</button>
      <button type="button" className="button account-secondary" aria-pressed={lists.favorites.includes(slug)}
        onClick={() => toggle("favorites")}><Icon name="heart" size={17} />علاقه‌مندی</button>
      <button type="button" className="button account-secondary" aria-pressed={lists.compare.includes(slug)}
        onClick={() => toggle("compare")}><Icon name="layers" size={17} />مقایسه</button>
    </div>
    <div className="product-action-buttons">
      {lists.favorites.length > 0 && <Link className="button account-secondary" href={productListHref("favorites", lists.favorites)}>مشاهدهٔ علاقه‌مندی‌ها</Link>}
      {lists.compare.length > 0 && <Link className="button account-secondary" href={productListHref("compare", lists.compare)}>مشاهدهٔ مقایسه</Link>}
    </div>
    <p role="status" className="product-action-status">{message}</p>
    <dialog className="share-dialog" ref={dialog} aria-labelledby="share-title">
      <h2 id="share-title">پیوند محصول</h2>
      <input aria-label="نشانی محصول" dir="ltr" readOnly value={shareUrl} onFocus={(event) => event.target.select()} />
      <form method="dialog"><button type="submit" className="button account-secondary">بستن</button></form>
    </dialog>
  </div>;
}
