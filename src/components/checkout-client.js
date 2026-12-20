"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import StoreProgress from "./store-progress";
import { number, priceDisplay } from "./store-format";

const EmptyCartArt = dynamic(() => import("./empty-cart-art"), {
  ssr: false,
  loading: () => <div aria-hidden="true" className="size-40" />,
});

const messages = {
  OUT_OF_STOCK: "موجودی یکی از کالاها کافی نیست. تعداد را در سبد بررسی کنید.",
  EMPTY_CART: "سبد خرید خالی است.",
  QUOTE_CHANGED: "قیمت یا جزئیات سفارش تغییر کرده است. جمع جدید را بررسی کنید.",
  ADDRESS_NOT_FOUND: "نشانی انتخاب‌شده در حساب شما در دسترس نیست.",
  PAYMENT_UNAVAILABLE: "پرداخت در این محیط در دسترس نیست.",
  PAYMENT_REVIEW: "نتیجهٔ این پرداخت نیاز به بررسی دارد.",
  UNAUTHORIZED: "برای ادامه وارد حساب کاربری شوید.",
};

async function send(path, data) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.code);
  return result;
}

const statusText = (error) => messages[error.message] ?? "عملیات انجام نشد. دوباره تلاش کنید.";

export function AddToCart({ variantId, available }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  async function add() {
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      await send("/api/cart", { action: "add", variantId, quantity: 1 });
      setMessage("به سبد اضافه شد.");
    } catch (error) {
      setError(true);
      setMessage(statusText(error));
    } finally {
      setBusy(false);
    }
  }
  return <div className="account-actions">
    <button className="button button-primary" type="button" disabled={!available || busy} onClick={add}>{busy ? <StoreProgress>در حال افزودن…</StoreProgress> : "افزودن به سبد"}</button>
    {message && <span role={error ? "alert" : "status"} className={error ? "account-error" : ""}>{message}{!error && <> <Link href="/cart" className="account-text-button">مشاهدهٔ سبد</Link></>}</span>}
  </div>;
}

export function CartView() {
  const [cart, setCart] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/cart", { signal: controller.signal }).then((response) => {
      if (!response.ok) throw new Error();
      return response.json();
    }).then(setCart).catch((error) => {
      if (error.name !== "AbortError") setError("سبد در دسترس نیست. صفحه را دوباره بارگیری کنید.");
    });
    return () => controller.abort();
  }, []);

  async function change(variantId, quantity) {
    setBusy(true);
    setError("");
    try {
      setCart(await send("/api/cart", { action: "set", variantId, quantity }));
    } catch (error) {
      setError(statusText(error));
    } finally {
      setBusy(false);
    }
  }

  return <>
    {error && <p role="alert" className="account-error">{error}</p>}
    {!cart && !error && <p role="status" className="store-loading-status"><StoreProgress>در حال بارگیری سبد…</StoreProgress></p>}
    {cart && !cart.lines.length && <div className="account-panel grid justify-items-center gap-4 py-8 text-center">
      <EmptyCartArt />
      <p>سبد خرید خالی است.</p>
      <Link className="button button-primary" href="/shop">مشاهدهٔ فروشگاه</Link>
    </div>}
    {cart?.lines.length > 0 && <div className="checkout-grid">
      <ul className="account-list">{cart.lines.map((line) => <li className="account-panel" key={line.id}>
        <h2><Link href={`/product/${encodeURIComponent(line.slug)}`}>{line.title}</Link></h2>
        <p><bdi dir="ltr">{line.sku}</bdi> · {priceDisplay(line.price)}</p>
        {(!line.active || line.stock < line.quantity) && <p className="out-of-stock">تعداد انتخابی قابل سفارش نیست.</p>}
        <div className="account-actions">
          <button type="button" className="button account-secondary" aria-label="کم کردن تعداد" disabled={busy || line.quantity < 2}
            onClick={() => change(line.id, line.quantity - 1)}>−</button>
          <bdi>{number(line.quantity)}</bdi>
          <button type="button" className="button account-secondary" aria-label="زیاد کردن تعداد" disabled={busy || !line.active || line.quantity >= Math.min(line.stock, 99)}
            onClick={() => change(line.id, line.quantity + 1)}>+</button>
          <button type="button" className="account-text-button" disabled={busy} onClick={() => change(line.id, 0)}>حذف</button>
        </div>
      </li>)}</ul>
      <aside className="account-panel">
        <h2>خلاصهٔ سبد</h2><p>جمع کالاها {priceDisplay(cart.subtotal)}</p>
        <Link className="button button-primary" href="/checkout">ادامه به تسویه‌حساب</Link>
      </aside>
    </div>}
  </>;
}

export function CheckoutForm({ addresses, shippingOptions }) {
  const [addressId, setAddress] = useState(addresses[0].id);
  const [shipping, setShipping] = useState(shippingOptions[0].id);
  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pendingRequest = useRef(null);
  const router = useRouter();

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (!quote) {
        const offer = await send("/api/checkout", { action: "quote", addressId, shipping });
        pendingRequest.current = crypto.randomUUID();
        setQuote(offer);
        return;
      }
      const result = await send("/api/checkout", {
        action: "order", addressId, shipping, version: quote.version, requestKey: pendingRequest.current,
      });
      router.push(result.paymentUrl ?? `/account/orders/${result.orderId}`);
    } catch (error) {
      if (["QUOTE_CHANGED", "OUT_OF_STOCK", "ADDRESS_NOT_FOUND", "EMPTY_CART"].includes(error.message)) setQuote(null);
      setError(statusText(error));
    } finally {
      setBusy(false);
    }
  }
  return <form className="checkout-grid" onSubmit={submit}>
    <div className="account-panel account-form">
      <label>نشانی ارسال<select value={addressId} disabled={busy} onChange={(event) => { setAddress(event.target.value); setQuote(null); }}>
        {addresses.map((address) => <option value={address.id} key={address.id}>{address.recipient}، {address.city}، {address.street_address}</option>)}
      </select></label>
      <label>روش ارسال<select value={shipping} disabled={busy} onChange={(event) => { setShipping(event.target.value); setQuote(null); }}>
        {shippingOptions.map((option) => <option value={option.id} key={option.id}>{option.label} · {priceDisplay(option.price)}</option>)}
      </select></label>
      <Link href="/account/addresses?next=checkout" className="account-text-button">مدیریت نشانی‌ها</Link>
    </div>
    <div className="account-panel">
      <h2>{quote ? "تأیید جمع سفارش" : "خلاصهٔ سفارش"}</h2>
      {quote ? <div aria-live="polite">
        <ul className="order-items">{quote.lines.map((line) => <li key={line.id}>{line.title} × {number(line.quantity)} · {priceDisplay(BigInt(line.price) * BigInt(line.quantity))}</li>)}</ul>
        <p>جمع کالاها {priceDisplay(quote.subtotal)}</p>
        <p>ارسال {priceDisplay(quote.shipping)}</p>
        <p><strong>مبلغ کل {priceDisplay(quote.total)}</strong></p>
      </div> : <p>پیش از پرداخت، قیمت و موجودی دوباره بررسی می‌شود.</p>}
      {error && <p role="alert" className="account-error">{error}</p>}
      <button type="submit" className="button button-primary" disabled={busy}>{busy ? <StoreProgress>در حال بررسی…</StoreProgress> : quote ? "تأیید و رفتن به درگاه" : "محاسبهٔ جمع سفارش"}</button>
    </div>
  </form>;
}

export function PaymentActions({ orderId, sandboxAuthority }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  async function pick(action) {
    setBusy(true);
    setError("");
    try {
      if (sandboxAuthority) {
        const { callback } = await send("/api/payment/sandbox", { authority: sandboxAuthority, outcome: action });
        // A full navigation exercises the actual gateway callback redirect sequence.
        window.location.assign(new URL(callback, window.location.origin));
      } else {
        const result = await send(`/api/orders/${orderId}/payment`, { action });
        if (result.paymentUrl) router.push(result.paymentUrl);
        else router.refresh();
      }
    } catch (error) {
      setError(statusText(error));
    } finally {
      setBusy(false);
    }
  }
  const options = sandboxAuthority
    ? [["paid", "پرداخت موفق آزمایشی"], ["failed", "پرداخت ناموفق"], ["cancelled", "انصراف در درگاه"]]
    : [["retry", "ادامهٔ پرداخت"], ["cancel", "لغو سفارش"]];
  return <>
    <div className="account-actions">{options.map(([action, label], index) =>
      <button key={action} type="button" className={`button ${index ? "account-secondary" : "button-primary"}`}
        disabled={busy} onClick={() => pick(action)}>{label}</button>)}</div>
    {error && <p className="account-error" role="alert">{error}</p>}
  </>;
}
