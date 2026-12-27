"use client";

import Link from "next/link";
import { Price } from "@/components/store-price";

import { useEffect, useRef, useState } from "react";
import { number } from "./store-format";
import { Icon } from "./store-icon";

const cartChanged = "mrbike:cart-changed";
let pendingMutation = Promise.resolve();

export function updateShoppingCart(data) {
  const request = pendingMutation.then(async () => {
    const response = await fetch("/api/cart", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
    });
    const cart = await response.json();
    if (!response.ok) throw new Error(cart.code);
    window.dispatchEvent(new CustomEvent(cartChanged, { detail: cart.lines }));
    return cart;
  });
  pendingMutation = request.catch(() => {});
  return request;
}

export function useCartQuantity(pathname) {
  const [quantity, setQuantity] = useState(0);
  useEffect(() => {
    let controller;
    async function refresh() {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      try {
        const response = await fetch("/api/cart", { signal: current.signal, cache: "no-store" });
        if (!response.ok) return;
        const { lines } = await response.json();
        if (!current.signal.aborted) setQuantity(lines.reduce((sum, item) => sum + Number(item.quantity), 0));
      } catch {
        // Keep the last known value while the connection is unavailable.
      }
    }
    function update(event) {
      controller?.abort();
      setQuantity(event.detail.reduce((sum, item) => sum + Number(item.quantity), 0));
    }
    refresh();
    window.addEventListener(cartChanged, update);
    window.addEventListener("focus", refresh);
    return () => {
      controller?.abort();
      window.removeEventListener(cartChanged, update);
      window.removeEventListener("focus", refresh);
    };
  }, [pathname]);
  return quantity;
}

export function CardCartButton({ variants }) {
  const [selected, select] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const submitting = useRef(false);
  const variantId = variants.length === 1 ? variants[0].id : selected;

  async function add(event) {
    event.preventDefault();
    if (!variantId || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    if (message?.error) setMessage(null);
    try {
      await updateShoppingCart({ action: "add", variantId, quantity: 1 });
      setMessage({ text: "به سبد خرید اضافه شد." });
    } catch (error) {
      setMessage({ error: true, text: error.message === "OUT_OF_STOCK"
        ? "موجودی کافی نیست." : "افزودن انجام نشد. دوباره تلاش کنید." });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const singleLabel = variants.length === 1 ? Object.values(variants[0].attributes).join(" / ") : "";
  return <form className="product-card-buy" onSubmit={add}>
    {singleLabel && <small>{singleLabel}</small>}
    {variants.length > 1 && <label>گزینهٔ محصول
      <select value={selected} onChange={(event) => { select(event.target.value); setMessage(null); }} disabled={busy} required>
        <option value="">انتخاب کنید</option>
        {variants.map(({ id, attributes, price, sku }) => <option value={id} key={id}>
          {Object.values(attributes).join(" / ") || sku} · <Price rial={price} />
        </option>)}
      </select>
    </label>}
    <div className="card-buy-actions" data-added={message && !message.error ? "true" : undefined}>
    <button className="button button-primary" disabled={!variantId || busy}>
      {message && !message.error ? <><span aria-hidden="true">+</span><span className="sr-only">افزودن یک عدد دیگر</span></> :
        <><Icon name="cart" size={16} /><span>{busy ? "در حال افزودن…" : "افزودن به سبد"}</span></>}
    </button>
    {message && !message.error && <Link className="button card-cart-link" href="/cart">
      <Icon name="check" size={16} /> دیدن سبد
    </Link>}
    </div>
    <span role="status" className="sr-only">{!message?.error && message?.text}</span>
    {message?.error && <p role="alert" className="account-error">{message.text}</p>}
  </form>;
}

export function CartCount({ quantity }) {
  return quantity > 0 && <span className="cart-quantity-badge" aria-hidden="true">{number(quantity)}</span>;
}
