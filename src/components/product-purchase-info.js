"use client";

import { Price } from "@/components/store-price";

import { useState } from "react";
import { number } from "./store-format";

export default function ProductPurchaseInfo({ warranty, returns, available, shippingMethods }) {
  const [methodId, setMethodId] = useState(shippingMethods[0]?.id);
  const method = shippingMethods.find(({ id }) => id === methodId);
  const [min, max] = method?.businessDays ?? [];

  return <div className="product-purchase-info">
    <section className="product-delivery" aria-labelledby="product-delivery-title">
      <h2 id="product-delivery-title">برآورد هزینه و زمان ارسال</h2>
      <div aria-live="polite">
        {!available ? <p>برای گزینهٔ ناموجود، برآورد ارسال نمایش داده نمی‌شود.</p> :
          method ? <dl>
            <div><dt>هزینهٔ برآوردی</dt><dd>{method.price === "0" ? "رایگان" : <Price rial={method.price} />}</dd></div>
            <div><dt>{method.id === "pickup" ? "زمان آماده‌سازی" : "زمان تقریبی تحویل"}</dt>
              <dd>{min === max ? number(min) : `${number(min)} تا ${number(max)}`} روز کاری</dd></div>
          </dl> : <p>در حال حاضر برآورد آنلاین برای این محصول در دسترس نیست.</p>}
      </div>
      {available && method && <>
        <label className="product-delivery-method">
          <span>روش دریافت</span>
          <select value={methodId} onChange={(event) => setMethodId(event.target.value)} aria-describedby="product-delivery-note">
            {shippingMethods.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
        </label>
        <p className="product-delivery-note" id="product-delivery-note">تعرفه و زمان تحویل نمونهٔ آزمایشی‌اند. هزینهٔ سفارش در تسویه‌حساب نمایش داده می‌شود.</p>
      </>}
    </section>
    <details className="product-policy">
      <summary>گارانتی</summary>
      <p dir="auto">{warranty || "شرایط گارانتی برای این محصول ثبت نشده است."}</p>
    </details>
    <details className="product-policy">
      <summary>شرایط مرجوعی</summary>
      <p dir="auto">{returns || "شرایط مرجوعی برای این محصول ثبت نشده است."}</p>
    </details>
  </div>;
}
