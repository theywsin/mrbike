"use client";

import { CurrencyContext, Price } from "@/components/store-price";

import Link from "next/link";
import Image from "next/image";
import { Icon } from "./store-icon";
import EmptyCartArt from "./empty-cart-art";
import { useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import PurchaseSteps from "./purchase-steps";
import OrderVariant from "./order-variant";
import StoreProgress from "./store-progress";
import { updateShoppingCart } from "./cart-interaction";
import { number, priceDisplay } from "./store-format";

const messages = {
  CART_CHANGED: "سبد تغییر کرده است. صفحه را دوباره بارگیری کنید.",
  COUPON_INVALID: "کد تخفیف برای این سبد معتبر نیست. کد را بررسی یا حذف کنید.",
  OUT_OF_STOCK: "موجودی یکی از کالاها کافی نیست. تعداد را در سبد بررسی کنید.",
  ORDER_TOTAL_RANGE: "مبلغ سفارش خارج از بازهٔ مجاز خرید است.",
  EMPTY_CART: "سبد خریدتان خالی است",
  QUOTE_CHANGED: "قیمت یا جزئیات سفارش تغییر کرده است. جمع جدید را بررسی کنید.",
  ADDRESS_NOT_FOUND: "نشانی انتخاب‌شده در حساب شما در دسترس نیست.",
  PAYMENT_UNAVAILABLE: "پرداخت در این محیط در دسترس نیست.",
  INVALID_TOTAL: "مبلغ سفارش برای پرداخت معتبر نیست. سبد خرید را بررسی کنید.",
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

export function AddToCart({ variantId, stock, price }) {
  const router = useRouter();
  const limit = Math.min(stock, 99);
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState("");
  const [added, setAdded] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);

  useEffect(() => {
    document.body.classList.add("purchase-route");
    return () => document.body.classList.remove("purchase-route");
  }, []);

  function chooseQuantity(next) {
    setAdded(false);
    setError("");
    setQuantity(next);
  }

  async function add(checkout) {
    if (submitting.current || added || quantity > limit) return;
    submitting.current = true;
    setBusy(checkout ? "checkout" : "cart");
    setError("");
    try {
      await updateShoppingCart({ action: "add", variantId, quantity });
      setAdded(true);
      if (checkout) router.push("/checkout");
    } catch (failure) {
      setError(statusText(failure));
    } finally {
      submitting.current = false;
      setBusy("");
    }
  }
  return <div className="account-actions detail-order-actions">
    {limit > 0 && <div className="detail-quantity" role="group" aria-label="تعداد خرید">
      <span>تعداد</span>
      <button type="button" aria-label="زیاد کردن تعداد" disabled={!!busy || quantity >= limit} onClick={() => chooseQuantity(quantity + 1)}>+</button>
      <output aria-label="تعداد انتخابی">{number(quantity)}</output>
      <button type="button" aria-label="کم کردن تعداد" disabled={!!busy || quantity <= 1} onClick={() => chooseQuantity(quantity - 1)}>−</button>
    </div>}
    <div className="buy-buttons" aria-busy={!!busy}>
      {added ? <>
        <span role="status">{number(quantity)} عدد به سبد اضافه شد.</span>
        <Link className="button button-primary" href="/cart">مشاهدهٔ سبد</Link>
        <Link className="button account-secondary" href="/checkout">تسویه‌حساب</Link>
      </> : <>
        {error ? <span role="alert" className="account-error">{error} <Link href="/cart" className="account-text-button">بررسی سبد</Link></span>
          : <span className="buy-total">{number(quantity)} عدد · <Price rial={price * BigInt(quantity)} /></span>}
        <button className="button button-primary" type="button" disabled={quantity > limit || !!busy} onClick={() => add(false)}>
          {busy === "cart" ? <StoreProgress>در حال افزودن…</StoreProgress> : <><Icon name="cart" size={19} /> افزودن به سبد</>}
        </button>
        {limit > 0 && <button className="button account-secondary" type="button" disabled={!!busy} aria-describedby="quick-buy-help" onClick={() => add(true)}>
          {busy === "checkout" ? <StoreProgress>در حال آماده‌سازی…</StoreProgress> : "خرید سریع"}
        </button>}
      </>}
    </div>
    {limit > 0 && <small id="quick-buy-help">{added
      ? "برای تغییر تعداد این کالا در سبد، «مشاهدهٔ سبد» را بزنید."
      : "خرید سریع این کالا را به سبد فعلی اضافه می‌کند و به تسویه‌حساب می‌رود."}</small>}
  </div>;
}

export function CartView() {
  const [cart, setCart] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const changing = useRef(false);
  const removal = useRef(null);
  const [pendingLine, setPendingLine] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/cart", { signal: controller.signal }).then((response) => {
      if (!response.ok) throw new Error();
      return response.json();
    }).then(setCart).catch((error) => {
      if (error.name !== "AbortError") setError({ message: "سبد در دسترس نیست. صفحه را دوباره بارگیری کنید." });
    });
    return () => controller.abort();
  }, []);

  async function changeCart(input) {
    if (changing.current) return;
    changing.current = true;
    setBusy(true);
    setError(null);
    try {
      setCart(await updateShoppingCart({ shipping: cart.method, ...input }));
    } catch (failure) {
      setError({
        variantId: input.variantId,
        action: input.action,
        message: input.action === "coupon" && failure.message === "INVALID_INPUT"
          ? "فرمت کد تخفیف درست نیست." : statusText(failure),
      });
    } finally {
      changing.current = false;
      setBusy(false);
    }
  }

  const change = (variantId, quantity) => changeCart({ action: "set", variantId, quantity });
  const itemCount = cart?.lines.reduce((total, line) => total + line.quantity, 0) ?? 0;
  const hasUnavailable = cart?.lines.some((line) => !line.active || line.stock < line.quantity);

  return <>
    {!cart && error && <p role="alert" className="account-error">{error.message}</p>}
    {!cart && !error && <p role="status" className="store-loading-status"><StoreProgress>در حال بارگیری سبد…</StoreProgress></p>}
    {cart && !cart.lines.length && <div className="account-panel cart-empty">
      <EmptyCartArt />
      <div className="cart-invitation">
      <h2>سبد خریدتان خالی است</h2>
      <p>دوچرخه و لوازم دلخواهتان را از فروشگاه انتخاب کنید. اگر بین مدل‌ها مردد هستید، از راهنمای خرید کمک بگیرید.</p>
      <div className="empty-links">
        <Link className="button button-primary" href="/shop">مشاهدهٔ فروشگاه <Icon name="arrow" size={18} /></Link>
        <Link className="button account-secondary" href="/guide"><Icon name="bike" size={20} /> راهنمای خرید</Link>
      </div>
      </div>
    </div>}
    {cart?.lines.length > 0 && <div className="checkout-grid cart-layout" aria-busy={busy}>
      <section aria-labelledby="cart-items-title">
        <h2 id="cart-items-title" className="cart-list-title">کالاهای انتخابی <span>{number(itemCount)} عدد</span></h2>
        <ul className="cart-lines" role="list">{cart.lines.map((line) => {
          const href = `/product/${encodeURIComponent(line.slug)}?variant=${line.id}`;
          const attributes = Object.entries(line.attributes ?? {}).map(([key, value]) => `${key}: ${String(value)}`).join("، ");
          return <li className="cart-line" key={line.id}>
            <Link href={href} className="cart-thumb" aria-label={line.title}>
              {line.image ? <Image src={`/api/media/${line.image}`} alt="" width={180} height={180} unoptimized /> : <Icon name="bike" size={35} />}
            </Link>
            <div className="cart-line-info">
              <h3><Link href={href}>{line.title}</Link></h3>
              <p className="cart-attributes">{attributes && <span>{attributes}</span>}<bdi>{line.sku}</bdi></p>
              {line.alternatives.some(option => option.stock >= line.quantity) && <label>تغییر مدل <select value="" disabled={busy}
                onChange={(event) => changeCart({ action: "swap", variantId: line.id, replacementId: event.target.value })}>
                <option value="" disabled>انتخاب مدل</option>
                {line.alternatives.map((option) => <option key={option.id} value={option.id} disabled={option.stock < line.quantity}>
                  {Object.values(option.attributes).join("، ") || option.sku}
                </option>)}
              </select></label>}
              <p className="cart-unit-price">قیمت واحد <Price rial={line.price} /></p>
              {(!line.active || line.stock < line.quantity) && <p className="out-of-stock">تعداد انتخابی قابل سفارش نیست.</p>}
            </div>
            <div className="cart-line-actions">
              <div className="cart-quantity" role="group" aria-label={`تعداد ${line.title}`}>
                <button type="button" aria-label="زیاد کردن تعداد" disabled={busy || !line.active || line.quantity >= Math.min(line.stock, 99)}
                  onClick={() => change(line.id, line.quantity + 1)}>+</button>
                <output aria-label="تعداد" aria-live="polite">{number(line.quantity)}</output>
                <button type="button" aria-label="کم کردن تعداد" disabled={busy || line.quantity < 2}
                  onClick={() => change(line.id, line.quantity - 1)}>−</button>
              </div>
              <div className="cart-line-total">
                {BigInt(line.compare_at ?? 0)>BigInt(line.price) && <del><Price rial={BigInt(line.compare_at) * BigInt(line.quantity)} /></del>}
                <strong><Price rial={BigInt(line.price) * BigInt(line.quantity)} /></strong>
              </div>
            </div>
            <button type="button" className="cart-remove" aria-label={`حذف ${line.title} از سبد`} disabled={busy}
              onClick={() => { setPendingLine(line); removal.current.showModal(); }}>
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 6h18M9 6V3h6v3m4 0-1 14q0 1-1 1H7q-1 0-1-1L5 6m5 4v7m4-7v7"/>
              </svg>
            </button>
            {error?.variantId === line.id && <p role="alert" className="account-error">{error.message}</p>}
          </li>;
        })}</ul>
        <dialog ref={removal} className="cart-confirm" aria-labelledby="remove-title">
          <h2 id="remove-title">کالا از سبد حذف شود؟</h2>
          <p>{pendingLine?.title}</p>
          <form method="dialog">
            <button className="button account-secondary">انصراف</button>
            <button className="button button-primary" onClick={()=>change(pendingLine.id,0)}>حذف از سبد</button>
          </form>
        </dialog>
      </section>
      <aside className="cart-summary" aria-labelledby="cart-summary-title">
        <h2 id="cart-summary-title">خلاصهٔ سفارش</h2>
        {cart.shippingOptions.length > 0 && <label className="cart-shipping">برآورد ارسال <select value={cart.method} disabled={busy}
          onChange={(event) => changeCart({ action: "estimate", shipping: event.target.value })}>
          {cart.shippingOptions.map(({ id, label }) => <option value={id} key={id}>{label}</option>)}
        </select></label>}
        {!cart.checkoutAvailable && <p role="status">ثبت سفارش در حال حاضر در دسترس نیست.</p>}
        {error?.action === "estimate" && <p role="alert" className="account-error">{error.message}</p>}
        <details className="cart-code" open={!!cart.couponCode || error?.action === "coupon"}>
          <summary>{cart.couponCode ? "کد تخفیف سبد" : "کد تخفیف دارید؟"}<Icon name="chevron" size={18}/></summary>
        <form className="account-form cart-coupon" onSubmit={(event) => {
          event.preventDefault();
          changeCart({ action: "coupon", coupon: new FormData(event.currentTarget).get("coupon") });
        }}>
          <label>کد تخفیف<input key={cart.couponCode ?? ""} name="coupon" dir="ltr" maxLength={32} defaultValue={cart.couponCode ?? ""}
            readOnly={busy} aria-describedby={error?.action === "coupon" ? "coupon-error" : undefined}
            onChange={() => { if (error?.action === "coupon") setError(null); }} /></label>
          <button type="submit" className="button account-secondary" disabled={busy}>اعمال کد</button>
          {cart.couponCode && <button type="button" className="account-text-button" disabled={busy}
            onClick={() => changeCart({ action: "coupon", coupon: "" })}>حذف کد</button>}
          {error?.action === "coupon" && <p role="alert" className="account-error" id="coupon-error">{error.message}</p>}
        </form>
        </details>
        {!cart.couponValid && <p role="status">کد تخفیف برای این سبد معتبر نیست. آن را حذف یا جایگزین کنید.</p>}
        <dl aria-live="polite">
          <div><dt>جمع کالاها ({number(itemCount)} عدد)</dt><dd><Price rial={BigInt(cart.subtotal) + BigInt(cart.markdown)} /></dd></div>
          {BigInt(cart.markdown) > 0n && <div className="cart-saving"><dt>تخفیف کالاها</dt><dd><Price rial={cart.markdown} /></dd></div>}
          {BigInt(cart.discount) > 0n && <div className="cart-saving"><dt>تخفیف کوپن</dt><dd><Price rial={cart.discount} /></dd></div>}
          <div><dt>هزینهٔ ارسال</dt><dd>{BigInt(cart.shipping) === 0n && cart.checkoutAvailable ? "رایگان" : <Price rial={cart.shipping} />}</dd></div>
          {BigInt(cart.tax) > 0n && <div><dt>مالیات</dt><dd><Price rial={cart.tax} /></dd></div>}
          {cart.fee !== "0" && <div><dt>هزینهٔ جانبی</dt><dd><Price rial={cart.fee} /></dd></div>}
          <div className="cart-summary-total"><dt>مبلغ برآوردی</dt><dd><Price rial={cart.total} /></dd></div>
        </dl>
        <div className="cart-continue">
          <div className="cart-mobile-price" aria-live="polite"><small>مبلغ برآوردی</small><strong><Price rial={cart.total} /></strong></div>
          {busy || hasUnavailable || !cart.couponValid || !cart.checkoutAvailable
          ? <button className="button button-primary" type="button" disabled>{busy ? "در حال به‌روزرسانی…" : "انتخاب نشانی"}</button>
          : <Link className="button button-primary" href={`/checkout?shipping=${cart.method}`}>ادامه و انتخاب نشانی <Icon name="arrow" size={18} /></Link>}
        </div>
        {hasUnavailable && <p className="out-of-stock">تعداد کالاهای ناموجود را اصلاح کنید یا آن‌ها را حذف کنید.</p>}
      </aside>
    </div>}
    {cart?.complements.length > 0 && <section className="account-panel cart-complements" aria-label="محصولات مکمل">
      <h2>محصولات مکمل</h2>
      <ul className="order-items">{cart.complements.map((item) => <li key={item.slug}>
        <Link className="account-text-button" href={`/product/${encodeURIComponent(item.slug)}`}>{item.title}</Link> · <Price rial={item.price} />
      </li>)}</ul>
    </section>}
  </>;
}

export function CheckoutForm({ addresses, shippingOptions, initialShipping, sandbox }) {
  const currency = useContext(CurrencyContext);
  const [addressId, setAddress] = useState(addresses[0].id);
  const selectedAddress = addresses.find((address) => address.id === addressId) ?? addresses[0];
  const [shipping, setShipping] = useState(initialShipping ?? shippingOptions[0].id);
  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pendingRequest = useRef(null);
  const submitting = useRef(false);
  const [delivery, setDelivery] = useState(false);
  const current = quote ? 4 : delivery ? 3 : 2;
  const method = shippingOptions.find(option => option.id === shipping);
  const heading = useRef(null);
  const previousStep = useRef(current);
  const router = useRouter();

  useEffect(() => {
    if (previousStep.current !== current) {
      previousStep.current = current;
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
    }
  }, [current]);

  function back(step) {
    if (submitting.current) return;
    setError("");
    setQuote(null);
    setDelivery(step === 3);
  }

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    if (current === 2) {
      setDelivery(true);
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      if (!quote) {
        const offer = await send("/api/checkout", { action: "quote", addressId: selectedAddress.id, shipping });
        pendingRequest.current = crypto.randomUUID();
        setQuote(offer);
      } else {
        const result = await send("/api/checkout", {
          action: "order", addressId: selectedAddress.id, shipping, version: quote.version, requestKey: pendingRequest.current,
        });
        if (result.paymentUrl?.startsWith("https://")) window.location.assign(result.paymentUrl);
        else router.push(result.paymentUrl ?? `/account/orders/${result.orderId}`);
        return;
      }
    } catch (error) {
      if (error.message === "UNAUTHORIZED") router.replace(`/login?next=checkout&shipping=${shipping}`);
      if (error.message === "ADDRESS_NOT_FOUND") router.refresh();
      if (["QUOTE_CHANGED", "CART_CHANGED", "COUPON_INVALID", "OUT_OF_STOCK", "ADDRESS_NOT_FOUND", "EMPTY_CART"].includes(error.message)) setQuote(null);
      setError(statusText(error));
    }
    submitting.current = false;
    setBusy(false);
  }
  return <>
    <PurchaseSteps current={current} onBack={back} busy={busy} />
    <form className="checkout-grid" onSubmit={submit} aria-busy={busy}>
      <section className="account-panel checkout-review" aria-labelledby="checkout-heading">
        <header>
          <h2 id="checkout-heading" ref={heading} tabIndex={-1}>
            {quote ? "مرور و پرداخت سفارش" : delivery ? "روش دریافت سفارش" : "انتخاب نشانی"}
          </h2>
          {!delivery && <Link href={`/account/addresses?next=checkout&shipping=${shipping}`} className="account-text-button">افزودن یا ویرایش نشانی</Link>}
        </header>
        {delivery && <div className="checkout-destination">
          <Icon name="pin" size={19} />
          <div><strong>{selectedAddress.recipient}</strong>
            <p>{selectedAddress.province}، {selectedAddress.city}، {selectedAddress.street_address}</p></div>
          <button type="button" disabled={busy} onClick={() => back(2)}>تغییر نشانی</button>
          {quote && <><Icon name="bike" size={20} /><strong>{method.label}</strong>
            <button type="button" disabled={busy} onClick={() => back(3)}>تغییر ارسال</button></>}
        </div>}
        {!delivery && <fieldset className="checkout-options" aria-label="نشانی تحویل">
          {addresses.map(address => <label key={address.id}>
            <input type="radio" name="address" checked={selectedAddress.id === address.id} onChange={() => setAddress(address.id)} />
            <span><strong>{address.recipient}</strong>
              <span>{address.province}، {address.city}، {address.street_address}</span>
              {address.postal_code && <small>کد پستی <bdi>{address.postal_code}</bdi></small>}
            </span>
          </label>)}
        </fieldset>}
        {delivery && !quote && <fieldset className="checkout-options" aria-label="روش ارسال" disabled={busy}>
          {shippingOptions.map(({ id, label, price, businessDays: [min, max] }) => <label key={id}>
            <input type="radio" name="shipping" checked={shipping === id} onChange={() => { setShipping(id); setError(""); }} />
            <span><strong>{label}</strong>
              <small>{id === "pickup" ? "آماده‌سازی" : "تحویل تقریبی"} در {number(min)}{max !== min && ` تا ${number(max)}`} روز کاری</small>
            </span>
            <strong>{price === "0" ? "رایگان" : priceDisplay(price, currency)}</strong>
          </label>)}
        </fieldset>}
        {quote && <div aria-live="polite">
          <ul className="order-items">{quote.lines.map(line => <li key={line.id}>
            <span>{line.title} <OrderVariant attributes={line.attributes} /> × {number(line.quantity)}</span>
            <strong><Price rial={BigInt(line.price) * BigInt(line.quantity)} /></strong>
          </li>)}</ul>
        <dl className="checkout-totals">
          <div><dt>جمع کالاها</dt><dd><Price rial={quote.subtotal} /></dd></div>
          {BigInt(quote.markdown) > 0n && <div><dt>تخفیف لحاظ‌شده در قیمت کالاها</dt><dd><Price rial={quote.markdown} /></dd></div>}
          <div><dt>تخفیف کوپن</dt><dd><Price rial={quote.discount} /></dd></div>
          <div><dt>ارسال</dt><dd><Price rial={quote.shipping} /></dd></div>
          <div><dt>مالیات</dt><dd><Price rial={quote.tax} /></dd></div>
          {quote.fee !== "0" && <div><dt>هزینهٔ جانبی</dt><dd><Price rial={quote.fee} /></dd></div>}
          <div><dt>مبلغ کل</dt><dd><Price rial={quote.total} /></dd></div>
        </dl>
        </div>}
        {delivery && !quote && <p className="checkout-note">در مرحلهٔ بعد قیمت و موجودی بررسی می‌شود و می‌توانید مبلغ نهایی را ببینید.</p>}
        {quote && sandbox && <p className="preview-notice">پرداخت آزمایشی است.</p>}
        {error && <p role="alert" className="account-error">{error}</p>}
        <div className="checkout-navigation">
          {delivery ? <button type="button" className="button account-secondary" disabled={busy} onClick={() => back(current - 1)}>قبلی</button>
            : <Link className="button account-secondary" href="/cart">بازگشت به سبد</Link>}
          <button key={current} type="submit" className="button button-primary" disabled={busy}>
            {busy ? <StoreProgress>در حال بررسی…</StoreProgress> : quote ? "تأیید و رفتن به درگاه" : delivery ? "مرور سفارش" : "انتخاب روش ارسال"}
            {!busy && <Icon name="arrow" size={18} />}
          </button>
        </div>
      </section>
    </form>
  </>;
}

export function PaymentActions({ orderId, sandboxAuthority, canRetry = true }) {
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
        return;
      } else {
        const result = await send(`/api/orders/${orderId}/payment`, { action });
        if (result.paymentUrl) {
          if (result.paymentUrl.startsWith("https://")) window.location.assign(result.paymentUrl);
          else router.push(result.paymentUrl);
          return;
        }
        router.refresh();
      }
    } catch (error) {
      setError(statusText(error));
    }
    setBusy(false);
  }
  const options = sandboxAuthority
    ? [["paid", "پرداخت موفق آزمایشی"], ["failed", "پرداخت ناموفق"], ["cancelled", "انصراف در درگاه"]]
    : [...(canRetry ? [["retry", "ادامهٔ پرداخت"]] : []), ["cancel", "لغو سفارش"]];
  return <>
    <div className="account-actions">{options.map(([action, label], index) =>
      <button key={action} type="button" className={`button ${index ? "account-secondary" : "button-primary"}`}
        disabled={busy} onClick={() => pick(action)}>{label}</button>)}</div>
    {error && <p className="account-error" role="alert">{error}</p>}
  </>;
}
